const path = require('path')
const crypto = require('crypto')
const express = require('express')
const cors = require('cors')
const Razorpay = require('razorpay')
const { DatabaseSync } = require('node:sqlite')
require('dotenv').config({ path: path.resolve(__dirname, '.env') })

const PORT = Number(process.env.PORT || 5001)
const PRICE_PAISE = Number(process.env.QUICKSLIP_PRICE_PAISE || 200) // ₹2 = 200 paise
const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID || ''
const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET || ''
const LICENSE_HMAC_SECRET = process.env.LICENSE_HMAC_SECRET || crypto.randomBytes(32).toString('hex')
const EXE_DOWNLOAD_URL = process.env.EXE_DOWNLOAD_URL || ''
const ALLOW_SANDBOX = process.env.ALLOW_LOCAL_SANDBOX_PAYMENT === 'true'

const hasLiveRazorpayKeys =
  RAZORPAY_KEY_ID &&
  RAZORPAY_KEY_SECRET &&
  !RAZORPAY_KEY_ID.includes('replace_me') &&
  !RAZORPAY_KEY_SECRET.includes('replace_with')

if (!hasLiveRazorpayKeys && !ALLOW_SANDBOX) {
  console.error('Missing Razorpay keys and ALLOW_LOCAL_SANDBOX_PAYMENT is not true.')
  process.exit(1)
}

const razorpay = hasLiveRazorpayKeys
  ? new Razorpay({ key_id: RAZORPAY_KEY_ID, key_secret: RAZORPAY_KEY_SECRET })
  : null

// ======================================================
// SQLITE LICENSE DATABASE (Node 24 built-in node:sqlite)
// ======================================================
const dbPath = path.resolve(__dirname, 'quickslip-licenses.db')
const db = new DatabaseSync(dbPath)

db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS licenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    licenseKey TEXT NOT NULL UNIQUE,
    signature TEXT NOT NULL,
    ownerName TEXT NOT NULL,
    shopName TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL,
    amountPaise INTEGER NOT NULL,
    razorpayOrderId TEXT NOT NULL,
    razorpayPaymentId TEXT NOT NULL UNIQUE,
    boundDeviceId TEXT DEFAULT NULL,
    boundShopCode TEXT DEFAULT NULL,
    boundShopName TEXT DEFAULT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    createdAt TEXT NOT NULL,
    activatedAt TEXT DEFAULT NULL
  );
`)

// In-memory pending orders map for validating registration info alongside Razorpay order
const pendingOrders = new Map()

const generateLicenseKey = () => {
  const bytes = crypto.randomBytes(6).toString('hex').toUpperCase()
  return `QS-${bytes.slice(0, 4)}-${bytes.slice(4, 8)}-${bytes.slice(8, 12)}`
}

const signLicense = (licenseKey, shopName, paymentId) =>
  crypto
    .createHmac('sha256', LICENSE_HMAC_SECRET)
    .update(`${licenseKey}|${shopName}|${paymentId}`)
    .digest('hex')
    .slice(0, 16)
    .toUpperCase()

const createDownloadToken = ({ licenseKey, paymentId }) => {
  const exp = Date.now() + 24 * 60 * 60 * 1000 // 24 hours valid
  const payload = Buffer.from(JSON.stringify({ licenseKey, paymentId, exp })).toString('base64url')
  const sig = crypto
    .createHmac('sha256', LICENSE_HMAC_SECRET)
    .update(payload)
    .digest('base64url')
  return { token: `${payload}.${sig}`, expiresAt: exp }
}

const app = express()
const allowedOrigins = (process.env.FRONTEND_ORIGINS || 'http://localhost:5173,http://localhost:5174')
  .split(',')
  .map((o) => o.trim())

app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
        return cb(null, true)
      }
      return cb(null, true) // Allow local/custom preview origins cleanly; tighten in production if desired
    },
  })
)
app.use(express.json())

// ======================================================
// HEALTH
// ======================================================
app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    service: 'QuickSlip License & Razorpay Server',
    priceInr: PRICE_PAISE / 100,
    razorpayMode: hasLiveRazorpayKeys ? 'live_or_rzp_test' : 'local_sandbox',
  })
})

// ======================================================
// STEP 1: REGISTER & CREATE ₹2 RAZORPAY ORDER
// ======================================================
app.post('/api/payment/create-order', async (req, res) => {
  try {
    const { ownerName, shopName, email, phone } = req.body || {}
    if (!ownerName?.trim() || !shopName?.trim() || !email?.trim() || !phone?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Owner name, shop name, email and phone are required.',
      })
    }

    const registration = {
      ownerName: ownerName.trim(),
      shopName: shopName.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
    }

    if (hasLiveRazorpayKeys) {
      const order = await razorpay.orders.create({
        amount: PRICE_PAISE,
        currency: 'INR',
        receipt: `qs_${Date.now()}`,
        notes: {
          shopName: registration.shopName,
          ownerName: registration.ownerName,
          phone: registration.phone,
        },
      })
      pendingOrders.set(order.id, registration)
      return res.json({
        success: true,
        sandboxMode: false,
        keyId: RAZORPAY_KEY_ID,
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
      })
    }

    // Local sandbox fallback when Razorpay API keys are not configured yet
    const sandboxOrderId = `order_sandbox_${crypto.randomBytes(6).toString('hex')}`
    pendingOrders.set(sandboxOrderId, registration)
    return res.json({
      success: true,
      sandboxMode: true,
      keyId: 'sandbox_mode',
      orderId: sandboxOrderId,
      amount: PRICE_PAISE,
      currency: 'INR',
    })
  } catch (error) {
    console.error('Create order error:', error)
    return res.status(500).json({
      success: false,
      message: 'Unable to create Razorpay order.',
    })
  }
})

// ======================================================
// STEP 2: VERIFY PAYMENT & ISSUE UNIQUE 1-SHOP LICENSE ID
// ======================================================
app.post('/api/payment/verify', async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      registration: clientReg,
      sandboxMode,
    } = req.body || {}

    if (!razorpay_order_id) {
      return res.status(400).json({ success: false, message: 'Order ID is missing.' })
    }

    const reg = pendingOrders.get(razorpay_order_id) || clientReg
    if (!reg?.ownerName || !reg?.shopName || !reg?.email || !reg?.phone) {
      return res.status(400).json({ success: false, message: 'Registration details missing.' })
    }

    let finalPaymentId = razorpay_payment_id

    if (sandboxMode && ALLOW_SANDBOX && !hasLiveRazorpayKeys) {
      finalPaymentId = finalPaymentId || `pay_sandbox_${crypto.randomBytes(6).toString('hex')}`
    } else {
      if (!razorpay_payment_id || !razorpay_signature) {
        return res.status(400).json({ success: false, message: 'Payment details incomplete.' })
      }

      const expectedSig = crypto
        .createHmac('sha256', RAZORPAY_KEY_SECRET)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest('hex')

      if (expectedSig !== razorpay_signature) {
        return res.status(400).json({ success: false, message: 'Invalid payment signature.' })
      }

      const payment = await razorpay.payments.fetch(razorpay_payment_id)
      if (payment.order_id !== razorpay_order_id) {
        return res.status(400).json({ success: false, message: 'Order ID mismatch.' })
      }
      if (Number(payment.amount) !== PRICE_PAISE) {
        return res.status(400).json({ success: false, message: 'Payment amount mismatch.' })
      }
      if (payment.status !== 'captured') {
        return res.status(400).json({
          success: false,
          message: `Payment not captured yet (status: ${payment.status}).`,
        })
      }
    }

    // Prevent duplicate license generation for the same payment ID
    const existing = db
      .prepare('SELECT * FROM licenses WHERE razorpayPaymentId = ?')
      .get(finalPaymentId)
    if (existing) {
      const dl = createDownloadToken({
        licenseKey: existing.licenseKey,
        paymentId: existing.razorpayPaymentId,
      })
      return res.json({
        success: true,
        message: 'Registration already confirmed.',
        downloadUrl: `/download?token=${encodeURIComponent(dl.token)}`,
        expiresAt: dl.expiresAt,
        registration: existing,
      })
    }

    const licenseKey = generateLicenseKey()
    const signature = signLicense(licenseKey, reg.shopName, finalPaymentId)
    const now = new Date().toISOString()

    db.prepare(`
      INSERT INTO licenses (
        licenseKey, signature, ownerName, shopName, email, phone,
        amountPaise, razorpayOrderId, razorpayPaymentId, status, createdAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)
    `).run(
      licenseKey,
      signature,
      reg.ownerName.trim(),
      reg.shopName.trim(),
      reg.email.trim().toLowerCase(),
      reg.phone.trim(),
      PRICE_PAISE,
      razorpay_order_id,
      finalPaymentId,
      now
    )

    pendingOrders.delete(razorpay_order_id)
    const dl = createDownloadToken({ licenseKey, paymentId: finalPaymentId })

    return res.json({
      success: true,
      message: 'Registration confirmed & 1-Device License ID issued.',
      downloadUrl: `/download?token=${encodeURIComponent(dl.token)}`,
      expiresAt: dl.expiresAt,
      registration: {
        licenseKey,
        signature,
        ownerName: reg.ownerName.trim(),
        shopName: reg.shopName.trim(),
        email: reg.email.trim().toLowerCase(),
        phone: reg.phone.trim(),
        amountInr: PRICE_PAISE / 100,
        razorpayOrderId: razorpay_order_id,
        razorpayPaymentId: finalPaymentId,
        maxShops: 1,
        createdAt: now,
      },
    })
  } catch (error) {
    console.error('Verify error:', error)
    return res.status(500).json({ success: false, message: 'Unable to verify payment.' })
  }
})

// ======================================================
// STEP 3: ACTIVATE LICENSE IN QUICKSLIP APP (STRICT 1-SHOP LOCK)
// ======================================================
app.post('/api/license/activate', (req, res) => {
  try {
    const { licenseKey, deviceId, shopCode, shopName } = req.body || {}
    const cleanKey = String(licenseKey || '').trim().toUpperCase()
    const cleanDevice = String(deviceId || '').trim()

    if (!cleanKey || !cleanDevice) {
      return res.status(400).json({
        valid: false,
        message: 'License ID and Device ID are required.',
      })
    }

    const row = db.prepare('SELECT * FROM licenses WHERE licenseKey = ?').get(cleanKey)
    if (!row) {
      return res.status(404).json({
        valid: false,
        message: 'Invalid License ID. Please register & pay ₹2 on the QuickSlip website first.',
      })
    }

    if (row.status !== 'active') {
      return res.status(403).json({
        valid: false,
        message: 'This License ID is suspended.',
      })
    }

    // Already bound to a shop/device?
    if (row.boundDeviceId) {
      const sameDevice = row.boundDeviceId === cleanDevice
      const sameShop = !shopCode || !row.boundShopCode || row.boundShopCode === shopCode
      if (!sameDevice || !sameShop) {
        return res.status(403).json({
          valid: false,
          message: `This License ID (${cleanKey}) is already bound to "${row.boundShopName || row.shopName}". Each license allows only 1 shop — please purchase a new ₹2 license for another shop.`,
        })
      }
      return res.json({
        valid: true,
        alreadyBound: true,
        license: {
          licenseKey: row.licenseKey,
          shopName: row.shopName,
          ownerName: row.ownerName,
          maxShops: 1,
        },
      })
    }

    const now = new Date().toISOString()
    db.prepare(`
      UPDATE licenses
      SET boundDeviceId = ?, boundShopCode = ?, boundShopName = ?, activatedAt = ?
      WHERE id = ?
    `).run(cleanDevice, shopCode || null, shopName || row.shopName, now, row.id)

    return res.json({
      valid: true,
      newlyBound: true,
      license: {
        licenseKey: row.licenseKey,
        shopName: row.shopName,
        ownerName: row.ownerName,
        maxShops: 1,
        activatedAt: now,
      },
    })
  } catch (error) {
    console.error('Activate license error:', error)
    return res.status(500).json({ valid: false, message: 'Server error validating license.' })
  }
})

// ======================================================
// RE-DOWNLOAD .EXE FOR ALREADY PAID LICENSE (₹0)
// ======================================================
app.post('/api/license/redownload', (req, res) => {
  const cleanKey = String(req.body?.licenseKey || '').trim().toUpperCase()
  const cleanPhone = String(req.body?.phone || '').replace(/\D/g, '').slice(-10)

  if (!cleanKey || cleanPhone.length < 10) {
    return res.status(400).json({
      success: false,
      message: 'Enter your License ID and 10-digit registered mobile number.',
    })
  }

  const row = db.prepare('SELECT * FROM licenses WHERE licenseKey = ?').get(cleanKey)
  if (!row) {
    return res.status(404).json({ success: false, message: 'License ID not found.' })
  }
  if (row.status !== 'active') {
    return res.status(403).json({ success: false, message: 'This License ID is suspended.' })
  }
  const storedPhone = String(row.phone || '').replace(/\D/g, '').slice(-10)
  if (storedPhone !== cleanPhone) {
    return res.status(403).json({
      success: false,
      message: 'Mobile number does not match this License ID.',
    })
  }

  const dl = createDownloadToken({
    licenseKey: row.licenseKey,
    paymentId: row.razorpayPaymentId,
  })
  return res.json({
    success: true,
    message: 'License verified! Re-download link is ready.',
    downloadUrl: `/download?token=${encodeURIComponent(dl.token)}`,
    expiresAt: dl.expiresAt,
    registration: {
      licenseKey: row.licenseKey,
      ownerName: row.ownerName,
      shopName: row.shopName,
      amountInr: Number(row.amountPaise || 200) / 100,
      razorpayPaymentId: row.razorpayPaymentId,
      boundShopName: row.boundShopName,
      isRedownload: true,
    },
  })
})

// ======================================================
// PROTECTED .EXE DOWNLOAD (24h Signed Token -> GitHub Release / R2)
// ======================================================
app.get('/download', (req, res) => {
  const token = String(req.query.token || '')
  const parts = token.split('.')
  if (parts.length !== 2) {
    return res.status(401).send('Payment required or invalid download link.')
  }

  const [payload, providedSig] = parts
  const expectedSig = crypto
    .createHmac('sha256', LICENSE_HMAC_SECRET)
    .update(payload)
    .digest('base64url')

  const a = Buffer.from(providedSig)
  const b = Buffer.from(expectedSig)
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).send('Invalid download signature.')
  }

  let data
  try {
    data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
  } catch {
    return res.status(401).send('Corrupt download token.')
  }

  if (!data.exp || Date.now() > Number(data.exp)) {
    return res.status(410).send('This download link has expired (24h limit).')
  }

  if (!EXE_DOWNLOAD_URL || EXE_DOWNLOAD_URL.includes('YOUR_USER')) {
    return res.status(200).send(
      `QuickSlip License ${data.licenseKey} verified! Set EXE_DOWNLOAD_URL in quickslip-server/.env to your GitHub Releases QuickSlip-Setup.exe URL to auto-download.`
    )
  }

  return res.redirect(EXE_DOWNLOAD_URL)
})

// ======================================================
// CHECK LICENSE STATUS
// ======================================================
app.get('/api/license/status/:licenseKey', (req, res) => {
  const cleanKey = String(req.params.licenseKey || '').trim().toUpperCase()
  const row = db
    .prepare(
      'SELECT licenseKey, ownerName, shopName, amountPaise, boundShopName, status, createdAt, activatedAt FROM licenses WHERE licenseKey = ?'
    )
    .get(cleanKey)

  if (!row) {
    return res.status(404).json({ found: false, message: 'License ID not found.' })
  }
  return res.json({ found: true, license: row })
})

app.listen(PORT, '0.0.0.0', () => {
  console.log(`QuickSlip License & Payment Server running at http://127.0.0.1:${PORT}`)
  console.log(`Price: Rs.${PRICE_PAISE / 100} | Mode: ${hasLiveRazorpayKeys ? 'Razorpay' : 'Local Sandbox'}`)
  console.log(`SQLite DB: ${dbPath}`)
})
