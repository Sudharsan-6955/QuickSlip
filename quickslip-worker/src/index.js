// QuickSlip Zero-Sleep Backend (Cloudflare Workers + D1 SQLite)

const encoder = new TextEncoder()

function corsHeaders(origin, allowed) {
  const allowOrigin = !allowed || allowed === '*' ? '*' : origin || '*'
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  }
}

function jsonResponse(data, status = 200, cors = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...cors,
    },
  })
}

async function importHmacKey(secret) {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  )
}

async function hmacHex(secret, message) {
  const key = await importHmacKey(secret)
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(message))
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function toBase64Url(bytes) {
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4)
  const bin = atob(padded)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

async function hmacBase64Url(secret, message) {
  const key = await importHmacKey(secret)
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(message))
  return toBase64Url(new Uint8Array(sig))
}

function timingSafeEqualStr(a, b) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  }
  return diff === 0
}

function randomHex(byteCount) {
  const bytes = new Uint8Array(byteCount)
  crypto.getRandomValues(bytes)
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function generateLicenseKey() {
  const h = randomHex(6).toUpperCase()
  return `QS-${h.slice(0, 4)}-${h.slice(4, 8)}-${h.slice(8, 12)}`
}

async function createDownloadToken(secret, { licenseKey, paymentId }) {
  const exp = Date.now() + 24 * 60 * 60 * 1000
  const payload = toBase64Url(encoder.encode(JSON.stringify({ licenseKey, paymentId, exp })))
  const sig = await hmacBase64Url(secret, payload)
  return { token: `${payload}.${sig}`, expiresAt: exp }
}

function hasLiveRazorpayKeys(env) {
  return Boolean(
    env.RAZORPAY_KEY_ID &&
      env.RAZORPAY_KEY_SECRET &&
      !env.RAZORPAY_KEY_ID.includes('replace_me') &&
      !env.RAZORPAY_KEY_SECRET.includes('replace_with')
  )
}

async function ensureSecurityTables(db) {
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS license_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        licenseKey TEXT NOT NULL,
        deviceId TEXT NOT NULL,
        pcName TEXT NOT NULL DEFAULT '',
        shopName TEXT NOT NULL DEFAULT '',
        outcome TEXT NOT NULL,
        createdAt TEXT NOT NULL
      )`
    )
    .run()
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const origin = request.headers.get('Origin') || '*'
    const cors = corsHeaders(origin, env.FRONTEND_ORIGINS || '*')

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors })
    }

    const pricePaise = Number(env.QUICKSLIP_PRICE_PAISE || 200)
    const hmacSecret = env.LICENSE_HMAC_SECRET || 'quickslip-default-change-in-cloudflare-secrets'
    const allowSandbox = env.ALLOW_LOCAL_SANDBOX_PAYMENT === 'true'
    const liveKeys = hasLiveRazorpayKeys(env)

    // --------------------------------------------------
    // HEALTH CHECK
    // --------------------------------------------------
    if (url.pathname === '/' || url.pathname === '/api/health') {
      return jsonResponse(
        {
          ok: true,
          service: 'QuickSlip Zero-Sleep License Worker (Cloudflare + D1)',
          priceInr: pricePaise / 100,
          razorpayMode: liveKeys ? 'razorpay' : 'sandbox',
        },
        200,
        cors
      )
    }

    // --------------------------------------------------
    // 1. CREATE RAZORPAY ORDER
    // --------------------------------------------------
    if (url.pathname === '/api/payment/create-order' && request.method === 'POST') {
      try {
        const body = await request.json()
        const { ownerName, shopName, email, phone } = body || {}
        if (!ownerName?.trim() || !shopName?.trim() || !email?.trim() || !phone?.trim()) {
          return jsonResponse(
            { success: false, message: 'Owner name, shop name, email and phone are required.' },
            400,
            cors
          )
        }

        const reg = {
          ownerName: ownerName.trim(),
          shopName: shopName.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
        }

        let orderId
        let sandboxMode = false

        if (liveKeys) {
          const auth = btoa(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`)
          const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
            method: 'POST',
            headers: {
              Authorization: `Basic ${auth}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              amount: pricePaise,
              currency: 'INR',
              receipt: `qs_${Date.now()}`,
              notes: {
                shopName: reg.shopName,
                ownerName: reg.ownerName,
                phone: reg.phone,
              },
            }),
          })
          const rzpOrder = await rzpRes.json()
          if (!rzpRes.ok || !rzpOrder.id) {
            return jsonResponse(
              { success: false, message: rzpOrder?.error?.description || 'Razorpay order failed.' },
              500,
              cors
            )
          }
          orderId = rzpOrder.id
        } else if (allowSandbox) {
          orderId = `order_sandbox_${randomHex(6)}`
          sandboxMode = true
        } else {
          return jsonResponse(
            { success: false, message: 'Razorpay keys not configured on worker.' },
            500,
            cors
          )
        }

        await env.DB.prepare(
          `INSERT OR REPLACE INTO pending_orders (orderId, ownerName, shopName, email, phone, createdAt)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
          .bind(orderId, reg.ownerName, reg.shopName, reg.email, reg.phone, new Date().toISOString())
          .run()

        return jsonResponse(
          {
            success: true,
            sandboxMode,
            keyId: liveKeys ? env.RAZORPAY_KEY_ID : 'sandbox_mode',
            orderId,
            amount: pricePaise,
            currency: 'INR',
          },
          200,
          cors
        )
      } catch (err) {
        return jsonResponse(
          { success: false, message: err.message || 'Create order failed.' },
          500,
          cors
        )
      }
    }

    // --------------------------------------------------
    // 2. VERIFY PAYMENT & ISSUE UNIQUE 1-DEVICE LICENSE
    // --------------------------------------------------
    if (url.pathname === '/api/payment/verify' && request.method === 'POST') {
      try {
        const body = await request.json()
        const {
          razorpay_order_id,
          razorpay_payment_id,
          razorpay_signature,
          registration: clientReg,
          sandboxMode,
        } = body || {}

        if (!razorpay_order_id) {
          return jsonResponse({ success: false, message: 'Order ID missing.' }, 400, cors)
        }

        const pending = await env.DB.prepare('SELECT * FROM pending_orders WHERE orderId = ?')
          .bind(razorpay_order_id)
          .first()
        const reg = pending || clientReg
        if (!reg?.ownerName || !reg?.shopName || !reg?.email || !reg?.phone) {
          return jsonResponse({ success: false, message: 'Registration details missing.' }, 400, cors)
        }

        let finalPaymentId = razorpay_payment_id
        if (sandboxMode && allowSandbox && !liveKeys) {
          finalPaymentId = finalPaymentId || `pay_sandbox_${randomHex(6)}`
        } else {
          if (!razorpay_payment_id || !razorpay_signature) {
            return jsonResponse({ success: false, message: 'Payment details incomplete.' }, 400, cors)
          }
          const expectedSig = await hmacHex(
            env.RAZORPAY_KEY_SECRET,
            `${razorpay_order_id}|${razorpay_payment_id}`
          )
          if (!timingSafeEqualStr(expectedSig, razorpay_signature)) {
            return jsonResponse({ success: false, message: 'Invalid payment signature.' }, 400, cors)
          }

          const auth = btoa(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`)
          const payRes = await fetch(`https://api.razorpay.com/v1/payments/${razorpay_payment_id}`, {
            headers: { Authorization: `Basic ${auth}` },
          })
          const payment = await payRes.json()
          if (!payRes.ok || payment.order_id !== razorpay_order_id) {
            return jsonResponse({ success: false, message: 'Payment order mismatch.' }, 400, cors)
          }
          if (Number(payment.amount) !== pricePaise) {
            return jsonResponse({ success: false, message: 'Payment amount mismatch.' }, 400, cors)
          }
          if (payment.status !== 'captured') {
            return jsonResponse(
              { success: false, message: `Payment not captured (${payment.status}).` },
              400,
              cors
            )
          }
        }

        const existing = await env.DB.prepare('SELECT * FROM licenses WHERE razorpayPaymentId = ?')
          .bind(finalPaymentId)
          .first()
        if (existing) {
          const dl = await createDownloadToken(hmacSecret, {
            licenseKey: existing.licenseKey,
            paymentId: existing.razorpayPaymentId,
          })
          return jsonResponse(
            {
              success: true,
              message: 'Registration already confirmed.',
              downloadUrl: `/download?token=${encodeURIComponent(dl.token)}`,
              expiresAt: dl.expiresAt,
              registration: existing,
            },
            200,
            cors
          )
        }

        const licenseKey = generateLicenseKey()
        const signature = (
          await hmacHex(hmacSecret, `${licenseKey}|${reg.shopName}|${finalPaymentId}`)
        )
          .slice(0, 16)
          .toUpperCase()
        const now = new Date().toISOString()

        await env.DB.prepare(
          `INSERT INTO licenses (
            licenseKey, signature, ownerName, shopName, email, phone,
            amountPaise, razorpayOrderId, razorpayPaymentId, status, createdAt
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)`
        )
          .bind(
            licenseKey,
            signature,
            reg.ownerName.trim(),
            reg.shopName.trim(),
            reg.email.trim().toLowerCase(),
            reg.phone.trim(),
            pricePaise,
            razorpay_order_id,
            finalPaymentId,
            now
          )
          .run()

        await env.DB.prepare('DELETE FROM pending_orders WHERE orderId = ?')
          .bind(razorpay_order_id)
          .run()

        const dl = await createDownloadToken(hmacSecret, {
          licenseKey,
          paymentId: finalPaymentId,
        })

        return jsonResponse(
          {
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
              amountInr: pricePaise / 100,
              razorpayOrderId: razorpay_order_id,
              razorpayPaymentId: finalPaymentId,
              maxShops: 1,
              createdAt: now,
            },
          },
          200,
          cors
        )
      } catch (err) {
        return jsonResponse(
          { success: false, message: err.message || 'Payment verification failed.' },
          500,
          cors
        )
      }
    }

    // --------------------------------------------------
    // 3. ACTIVATE LICENSE (STRICT 1 DEVICE + 1 SHOP)
    // --------------------------------------------------
    if (url.pathname === '/api/license/activate' && request.method === 'POST') {
      try {
        const body = await request.json()
        const cleanKey = String(body?.licenseKey || '').trim().toUpperCase()
        const cleanDevice = String(body?.deviceId || '').trim()
        const pcName = String(body?.pcName || '').trim()
        const shopCode = body?.shopCode || null
        const shopName = body?.shopName || null

        if (!cleanKey || !cleanDevice) {
          return jsonResponse(
            { valid: false, message: 'License ID and Device ID are required.' },
            400,
            cors
          )
        }

        await ensureSecurityTables(env.DB)

        const row = await env.DB.prepare('SELECT * FROM licenses WHERE licenseKey = ?')
          .bind(cleanKey)
          .first()
        if (!row) {
          return jsonResponse(
            {
              valid: false,
              message: 'Invalid License ID. Please register & pay on QuickSlip website first.',
            },
            404,
            cors
          )
        }
        if (row.status !== 'active') {
          return jsonResponse({ valid: false, message: 'This License ID is suspended.' }, 403, cors)
        }

        const now = new Date().toISOString()

        if (row.boundDeviceId) {
          const sameDevice = row.boundDeviceId === cleanDevice
          const sameShop = !shopCode || !row.boundShopCode || row.boundShopCode === shopCode
          if (!sameDevice || !sameShop) {
            await env.DB.prepare(
              `INSERT INTO license_events (licenseKey, deviceId, pcName, shopName, outcome, createdAt)
               VALUES (?, ?, ?, ?, 'BLOCKED_OTHER_PC', ?)`
            )
              .bind(cleanKey, cleanDevice, pcName, shopName || '', now)
              .run()

            return jsonResponse(
              {
                valid: false,
                message: `SECURITY BLOCK: License ${cleanKey} is already permanently bound to "${row.boundShopName || row.shopName}" (${row.boundDeviceId}). Copying to PC "${pcName || cleanDevice}" is not permitted.`,
              },
              403,
              cors
            )
          }
          await env.DB.prepare(
            `INSERT INTO license_events (licenseKey, deviceId, pcName, shopName, outcome, createdAt)
             VALUES (?, ?, ?, ?, 'ACTIVATED_MATCH', ?)`
          )
            .bind(cleanKey, cleanDevice, pcName, shopName || row.shopName, now)
            .run()

          return jsonResponse(
            {
              valid: true,
              alreadyBound: true,
              license: {
                licenseKey: row.licenseKey,
                shopName: row.shopName,
                ownerName: row.ownerName,
                maxShops: 1,
              },
            },
            200,
            cors
          )
        }

        await env.DB.prepare(
          `UPDATE licenses SET boundDeviceId = ?, boundShopCode = ?, boundShopName = ?, activatedAt = ? WHERE id = ?`
        )
          .bind(cleanDevice, shopCode, shopName || row.shopName, now, row.id)
          .run()

        await env.DB.prepare(
          `INSERT INTO license_events (licenseKey, deviceId, pcName, shopName, outcome, createdAt)
           VALUES (?, ?, ?, ?, 'ACTIVATED', ?)`
        )
          .bind(cleanKey, cleanDevice, pcName, shopName || row.shopName, now)
          .run()

        return jsonResponse(
          {
            valid: true,
            newlyBound: true,
            license: {
              licenseKey: row.licenseKey,
              shopName: row.shopName,
              ownerName: row.ownerName,
              maxShops: 1,
              activatedAt: now,
            },
          },
          200,
          cors
        )
      } catch (err) {
        return jsonResponse(
          { valid: false, message: err.message || 'Activation failed.' },
          500,
          cors
        )
      }
    }

    // --------------------------------------------------
    // 4. RE-DOWNLOAD .EXE FOR ALREADY PAID LICENSE (₹0)
    // --------------------------------------------------
    if (url.pathname === '/api/license/redownload' && request.method === 'POST') {
      try {
        const body = await request.json()
        const cleanKey = String(body?.licenseKey || '').trim().toUpperCase()
        const cleanPhone = String(body?.phone || '').replace(/\D/g, '').slice(-10)

        if (!cleanKey || cleanPhone.length < 10) {
          return jsonResponse(
            { success: false, message: 'Enter your License ID and 10-digit registered mobile number.' },
            400,
            cors
          )
        }

        const row = await env.DB.prepare('SELECT * FROM licenses WHERE licenseKey = ?')
          .bind(cleanKey)
          .first()
        if (!row) {
          return jsonResponse(
            { success: false, message: 'License ID not found. Please check and try again.' },
            404,
            cors
          )
        }
        if (row.status !== 'active') {
          return jsonResponse(
            { success: false, message: 'This License ID is suspended.' },
            403,
            cors
          )
        }

        const storedPhone = String(row.phone || '').replace(/\D/g, '').slice(-10)
        if (storedPhone !== cleanPhone) {
          return jsonResponse(
            { success: false, message: 'Mobile number does not match this License ID.' },
            403,
            cors
          )
        }

        const dl = await createDownloadToken(hmacSecret, {
          licenseKey: row.licenseKey,
          paymentId: row.razorpayPaymentId,
        })

        return jsonResponse(
          {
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
          },
          200,
          cors
        )
      } catch (err) {
        return jsonResponse(
          { success: false, message: err.message || 'Unable to verify license.' },
          500,
          cors
        )
      }
    }

    // --------------------------------------------------
    // 5. PROTECTED .EXE DOWNLOAD REDIRECT
    // --------------------------------------------------
    if (url.pathname === '/download' && request.method === 'GET') {
      const token = url.searchParams.get('token') || ''
      const parts = token.split('.')
      if (parts.length !== 2) {
        return new Response('Payment required or invalid download link.', { status: 401 })
      }
      const [payload, providedSig] = parts
      const expectedSig = await hmacBase64Url(hmacSecret, payload)
      if (!timingSafeEqualStr(expectedSig, providedSig)) {
        return new Response('Invalid download signature.', { status: 401 })
      }

      let data
      try {
        data = JSON.parse(new TextDecoder().decode(fromBase64Url(payload)))
      } catch {
        return new Response('Corrupt download token.', { status: 401 })
      }

      if (!data.exp || Date.now() > Number(data.exp)) {
        return new Response('This download link has expired (24h limit).', { status: 410 })
      }

      let targetExeUrl = env.EXE_DOWNLOAD_URL || ''
      const repo = env.GITHUB_REPO || 'Sudharsan-6955/QuickSlip'
      try {
        const ghRes = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
          headers: {
            'User-Agent': 'QuickSlip-License-Worker',
            Accept: 'application/vnd.github+json',
          },
          cf: { cacheTtl: 300, cacheEverything: true },
        })
        if (ghRes.ok) {
          const release = await ghRes.json()
          const exeAsset = (release.assets || []).find(
            (a) => typeof a.name === 'string' && a.name.toLowerCase().endsWith('.exe')
          )
          if (exeAsset?.browser_download_url) {
            targetExeUrl = exeAsset.browser_download_url
          }
        }
      } catch {
        // fallback to env.EXE_DOWNLOAD_URL
      }

      if (!targetExeUrl || targetExeUrl.includes('YOUR_USER')) {
        return new Response(
          `QuickSlip License ${data.licenseKey} verified! Update EXE_DOWNLOAD_URL in wrangler.toml to your GitHub Releases .exe URL.`,
          { status: 200 }
        )
      }

      return Response.redirect(targetExeUrl, 302)
    }

    // --------------------------------------------------
    // 6. ADMIN AUDIT & REGISTERED PC VERIFICATION
    // --------------------------------------------------
    if (url.pathname === '/api/license/audit' && request.method === 'POST') {
      try {
        await ensureSecurityTables(env.DB)
        const body = await request.json()
        const cleanKey = String(body?.licenseKey || '').trim().toUpperCase()
        const cleanDevice = String(body?.deviceId || '').trim()
        const pcName = String(body?.pcName || '').trim()
        const shopName = String(body?.shopName || '').trim()

        if (!cleanKey || !cleanDevice) {
          return jsonResponse(
            { authorized: false, message: 'License Key and Device ID required.' },
            400,
            cors
          )
        }

        const row = await env.DB.prepare('SELECT * FROM licenses WHERE licenseKey = ?')
          .bind(cleanKey)
          .first()
        if (!row) {
          return jsonResponse(
            { authorized: false, message: 'License ID not found on QuickSlip Server.' },
            404,
            cors
          )
        }

        const now = new Date().toISOString()

        if (row.boundDeviceId && row.boundDeviceId !== cleanDevice) {
          await env.DB.prepare(
            `INSERT INTO license_events (licenseKey, deviceId, pcName, shopName, outcome, createdAt)
             VALUES (?, ?, ?, ?, 'BLOCKED_OTHER_PC', ?)`
          )
            .bind(cleanKey, cleanDevice, pcName, shopName, now)
            .run()

          return jsonResponse(
            {
              authorized: false,
              message: `SECURITY ALERT: This License ID belongs to PC "${row.boundDeviceId}", NOT this PC ("${pcName || cleanDevice}").`,
            },
            403,
            cors
          )
        }

        // If unbound on server (e.g. legacy pre-server activation) bind now cleanly
        if (!row.boundDeviceId) {
          await env.DB.prepare(
            `UPDATE licenses SET boundDeviceId = ?, boundShopName = ?, activatedAt = ? WHERE id = ?`
          )
            .bind(cleanDevice, shopName || row.shopName, now, row.id)
            .run()
        }

        // Ensure owner PC Name is recorded in license_events
        const existingPcEvent = await env.DB.prepare(
          `SELECT id FROM license_events WHERE licenseKey = ? AND deviceId = ? AND pcName != '' LIMIT 1`
        )
          .bind(cleanKey, cleanDevice)
          .first()
        if (!existingPcEvent && pcName) {
          await env.DB.prepare(
            `INSERT INTO license_events (licenseKey, deviceId, pcName, shopName, outcome, createdAt)
             VALUES (?, ?, ?, ?, 'VERIFIED_OWNER_PC', ?)`
          )
            .bind(cleanKey, cleanDevice, pcName, shopName || row.shopName, now)
            .run()
        }

        const eventsRes = await env.DB.prepare(
          `SELECT deviceId, pcName, shopName, outcome, createdAt
           FROM license_events WHERE licenseKey = ? ORDER BY id DESC LIMIT 12`
        )
          .bind(cleanKey)
          .all()

        const events = eventsRes?.results || []
        const ownerEvent = events.find((e) => e.deviceId === cleanDevice && e.pcName)
        const blockedAttempts = events.filter((e) => e.outcome === 'BLOCKED_OTHER_PC')

        return jsonResponse(
          {
            authorized: true,
            registeredPcName: ownerEvent?.pcName || pcName || 'Registered PC',
            boundDeviceId: row.boundDeviceId || cleanDevice,
            boundShopName: row.boundShopName || row.shopName,
            ownerName: row.ownerName,
            status: row.status,
            activatedAt: row.activatedAt || now,
            blockedAttemptsCount: blockedAttempts.length,
            events,
          },
          200,
          cors
        )
      } catch (err) {
        return jsonResponse(
          { authorized: false, message: err.message || 'Audit check failed.' },
          500,
          cors
        )
      }
    }

    // --------------------------------------------------
    // 7. CHECK LICENSE STATUS
    // --------------------------------------------------
    if (url.pathname.startsWith('/api/license/status/') && request.method === 'GET') {
      const cleanKey = decodeURIComponent(url.pathname.replace('/api/license/status/', ''))
        .trim()
        .toUpperCase()
      const row = await env.DB.prepare(
        `SELECT licenseKey, ownerName, shopName, amountPaise, boundShopName, status, createdAt, activatedAt
         FROM licenses WHERE licenseKey = ?`
      )
        .bind(cleanKey)
        .first()
      if (!row) {
        return jsonResponse({ found: false, message: 'License ID not found.' }, 404, cors)
      }
      return jsonResponse({ found: true, license: row }, 200, cors)
    }

    return jsonResponse({ success: false, message: 'Route not found' }, 404, cors)
  },
}
