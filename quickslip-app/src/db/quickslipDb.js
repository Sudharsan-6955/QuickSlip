import { getCurrentTime, getTodayDate } from '../utils/format'

const DB_NAME = 'quickslip_pos_db'
const DB_VERSION = 1
const STORES = ['shops', 'users', 'products', 'bills', 'held_bills']
const DEVICE_KEY = 'quickslip_device_id_v1'
export const LICENSE_SERVER_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:5001'
export const WEBSITE_URL = import.meta.env.VITE_WEBSITE_URL || 'http://localhost:5174'

export const getOrCreateDeviceId = () => {
  let id = localStorage.getItem(DEVICE_KEY)
  if (!id) {
    id = `DEV-${crypto.randomUUID().slice(0, 12).toUpperCase()}`
    localStorage.setItem(DEVICE_KEY, id)
  }
  return id
}

let dbPromise = null

const openDb = () => {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = (event) => {
      const db = event.target.result
      if (!db.objectStoreNames.contains('shops')) {
        db.createObjectStore('shops', { keyPath: 'id', autoIncrement: true })
      }
      if (!db.objectStoreNames.contains('users')) {
        const userStore = db.createObjectStore('users', { keyPath: 'id', autoIncrement: true })
        userStore.createIndex('shopId', 'shopId', { unique: false })
        userStore.createIndex('username', 'username', { unique: true })
      }
      if (!db.objectStoreNames.contains('products')) {
        const prodStore = db.createObjectStore('products', { keyPath: 'id', autoIncrement: true })
        prodStore.createIndex('shopId', 'shopId', { unique: false })
      }
      if (!db.objectStoreNames.contains('bills')) {
        const billStore = db.createObjectStore('bills', { keyPath: 'id', autoIncrement: true })
        billStore.createIndex('shopId', 'shopId', { unique: false })
        billStore.createIndex('billDate', 'billDate', { unique: false })
      }
      if (!db.objectStoreNames.contains('held_bills')) {
        const heldStore = db.createObjectStore('held_bills', { keyPath: 'id', autoIncrement: true })
        heldStore.createIndex('shopId', 'shopId', { unique: false })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  return dbPromise
}

const txRequest = (storeName, mode, operation) =>
  openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, mode)
        const store = tx.objectStore(storeName)
        const req = operation(store)
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error)
      })
  )

const getAllByShop = (storeName, shopId) =>
  openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readonly')
        const index = tx.objectStore(storeName).index('shopId')
        const req = index.getAll(Number(shopId))
        req.onsuccess = () => resolve(req.result || [])
        req.onerror = () => reject(req.error)
      })
  )

const getAllRecords = (storeName) =>
  txRequest(storeName, 'readonly', (store) => store.getAll())

// ======================================================
// CRYPTO HELPERS (Web Crypto API — zero external deps)
// ======================================================
export const hashSecret = async (secret, existingSalt = null) => {
  const saltBytes = existingSalt
    ? Uint8Array.from(atob(existingSalt), (c) => c.charCodeAt(0))
    : crypto.getRandomValues(new Uint8Array(12))
  const saltB64 = existingSalt || btoa(String.fromCharCode(...saltBytes))
  const encoded = new TextEncoder().encode(`${saltB64}:${secret}`)
  const digest = await crypto.subtle.digest('SHA-256', encoded)
  const hashB64 = btoa(String.fromCharCode(...new Uint8Array(digest)))
  return `${saltB64}$${hashB64}`
}

export const verifySecret = async (secret, storedHash) => {
  if (!storedHash || !storedHash.includes('$')) return false
  const [saltB64] = storedHash.split('$')
  const candidate = await hashSecret(secret, saltB64)
  return candidate === storedHash
}

// ======================================================
// AUTH & SHOPS
// ======================================================
export const getAllShops = async () => getAllRecords('shops')

export const getShopById = async (shopId) =>
  txRequest('shops', 'readonly', (s) => s.get(Number(shopId)))

export const createShopAndAdmin = async ({
  licenseKey,
  shopName,
  ownerName,
  phone,
  address,
  gstNumber = '',
  upiId = '',
  username,
  password,
  pin = '1234',
  skipServerActivation = false,
}) => {
  const cleanLicense = String(licenseKey || '').trim().toUpperCase()
  if (!cleanLicense) {
    throw new Error('A valid QuickSlip License ID is required to register a shop.')
  }

  const existingShops = await getAllShops()
  if (existingShops.some((s) => (s.licenseKey || '').toUpperCase() === cleanLicense)) {
    throw new Error(
      `License ${cleanLicense} is already used for another shop on this device. Each ₹2 license allows 1 shop only.`
    )
  }

  const cleanUsername = username.trim().toLowerCase()
  const users = await getAllRecords('users')
  if (users.some((u) => u.username.toLowerCase() === cleanUsername)) {
    throw new Error('Username already exists. Choose a different username.')
  }

  const now = new Date().toISOString()
  const shopCode = `QS${Date.now().toString().slice(-6)}`

  // Enforce 1-Shop License Binding via QuickSlip License Server
  if (!skipServerActivation) {
    let resp
    try {
      resp = await fetch(`${LICENSE_SERVER_URL}/api/license/activate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          licenseKey: cleanLicense,
          deviceId: getOrCreateDeviceId(),
          shopCode,
          shopName: shopName.trim(),
        }),
      })
    } catch {
      throw new Error(
        'Cannot reach QuickSlip License Server to verify License ID. Ensure quickslip-server is running.'
      )
    }

    const data = await resp.json().catch(() => ({}))
    if (!resp.ok || !data.valid) {
      throw new Error(data.message || 'License verification failed.')
    }
  }

  const shopId = await txRequest('shops', 'readwrite', (s) =>
    s.add({
      shopCode,
      licenseKey: cleanLicense,
      shopName: shopName.trim(),
      ownerName: ownerName.trim(),
      phone: phone.trim(),
      phone2: '',
      address: address.trim(),
      gstNumber: gstNumber.trim().toUpperCase(),
      upiId: upiId.trim(),
      tagline: 'Quality Products • Fast Service',
      receiptFooter: 'Thank you for visiting! Come again.',
      billPrefix: 'QS',
      defaultPaperSize: '80mm',
      logo: '',
      createdAt: now,
      updatedAt: now,
    })
  )

  const passwordHash = await hashSecret(password)
  const pinHash = await hashSecret(pin || '1234')

  const userId = await txRequest('users', 'readwrite', (s) =>
    s.add({
      shopId,
      username: cleanUsername,
      displayName: ownerName.trim(),
      passwordHash,
      pinHash,
      role: 'admin',
      isActive: true,
      createdAt: now,
      updatedAt: now,
    })
  )

  const shop = await getShopById(shopId)
  const user = await txRequest('users', 'readonly', (s) => s.get(userId))
  return { shop, user: sanitizeUser(user) }
}

export const loginUser = async ({ username, password }) => {
  const clean = username.trim().toLowerCase()
  const users = await getAllRecords('users')
  const user = users.find((u) => u.username.toLowerCase() === clean)
  if (!user) throw new Error('Invalid username or password')
  if (user.isActive === false) throw new Error('This staff account is disabled')

  const valid = await verifySecret(password, user.passwordHash)
  if (!valid) throw new Error('Invalid username or password')

  const shop = await getShopById(user.shopId)
  if (!shop) throw new Error('Shop not found for this account')
  return { shop, user: sanitizeUser(user) }
}

export const verifyQuickPin = async (userId, pin) => {
  const user = await txRequest('users', 'readonly', (s) => s.get(Number(userId)))
  if (!user || user.isActive === false) return false
  return verifySecret(pin, user.pinHash)
}

export const updateShopSettings = async (shopId, updates) => {
  const existing = await getShopById(shopId)
  if (!existing) throw new Error('Shop not found')
  const updated = {
    ...existing,
    ...updates,
    id: existing.id,
    gstNumber: (updates.gstNumber ?? existing.gstNumber ?? '').trim().toUpperCase(),
    updatedAt: new Date().toISOString(),
  }
  await txRequest('shops', 'readwrite', (s) => s.put(updated))
  return updated
}

// ======================================================
// STAFF MANAGEMENT
// ======================================================
const sanitizeUser = (u) => {
  if (!u) return null
  const { passwordHash, pinHash, ...safe } = u
  return safe
}

export const getStaffByShop = async (shopId) => {
  const users = await getAllByShop('users', shopId)
  return users.map(sanitizeUser).sort((a, b) => a.id - b.id)
}

export const createStaffAccount = async (shopId, { username, displayName, password, pin = '1234' }) => {
  const clean = username.trim().toLowerCase()
  if (!clean) throw new Error('Username is required')
  if (!password || password.length < 4) throw new Error('Password must be at least 4 characters')

  const allUsers = await getAllRecords('users')
  if (allUsers.some((u) => u.username.toLowerCase() === clean)) {
    throw new Error('Username already exists')
  }

  const now = new Date().toISOString()
  const passwordHash = await hashSecret(password)
  const pinHash = await hashSecret(pin || '1234')
  const id = await txRequest('users', 'readwrite', (s) =>
    s.add({
      shopId: Number(shopId),
      username: clean,
      displayName: (displayName || clean).trim(),
      passwordHash,
      pinHash,
      role: 'staff',
      isActive: true,
      createdAt: now,
      updatedAt: now,
    })
  )
  const created = await txRequest('users', 'readonly', (s) => s.get(id))
  return sanitizeUser(created)
}

export const updateUserStatusOrPin = async (userId, { isActive, newPassword, newPin }) => {
  const user = await txRequest('users', 'readonly', (s) => s.get(Number(userId)))
  if (!user) throw new Error('User not found')
  const updated = {
    ...user,
    isActive: isActive !== undefined ? isActive : user.isActive,
    passwordHash: newPassword ? await hashSecret(newPassword) : user.passwordHash,
    pinHash: newPin ? await hashSecret(newPin) : user.pinHash,
    updatedAt: new Date().toISOString(),
  }
  await txRequest('users', 'readwrite', (s) => s.put(updated))
  return sanitizeUser(updated)
}

// ======================================================
// PRODUCTS CRUD + BULK IMPORT
// ======================================================
export const getProductsByShop = async (shopId, includeInactive = false) => {
  const list = await getAllByShop('products', shopId)
  return list
    .filter((p) => includeInactive || p.isActive !== false)
    .sort((a, b) => b.id - a.id)
}

export const saveProduct = async (shopId, product) => {
  const now = new Date().toISOString()
  const existingList = await getAllByShop('products', shopId)
  const cleanName = (product.name || '').trim()
  if (!cleanName) throw new Error('Product name is required')

  const duplicate = existingList.find(
    (p) =>
      p.isActive !== false &&
      p.name.toLowerCase() === cleanName.toLowerCase() &&
      p.id !== product.id
  )
  if (duplicate) throw new Error(`"${cleanName}" already exists in products`)

  const payload = {
    shopId: Number(shopId),
    name: cleanName,
    category: (product.category || 'General').trim() || 'General',
    sku: (product.sku || '').trim(),
    unit: (product.unit || 'piece').trim(),
    defaultPrice: Number(product.defaultPrice || 0),
    gstRate: Number(product.gstRate || 0),
    stock: product.stock === '' || product.stock === null || product.stock === undefined
      ? null
      : Number(product.stock),
    lowStockThreshold: Number(product.lowStockThreshold ?? 5),
    isActive: product.isActive !== false,
    updatedAt: now,
  }

  if (product.id) {
    const existing = await txRequest('products', 'readonly', (s) => s.get(Number(product.id)))
    const updated = { ...existing, ...payload, id: Number(product.id) }
    await txRequest('products', 'readwrite', (s) => s.put(updated))
    return updated
  }

  const id = await txRequest('products', 'readwrite', (s) =>
    s.add({ ...payload, createdAt: now })
  )
  return { ...payload, id, createdAt: now }
}

export const deleteProduct = async (productId) => {
  const existing = await txRequest('products', 'readonly', (s) => s.get(Number(productId)))
  if (!existing) return
  await txRequest('products', 'readwrite', (s) =>
    s.put({ ...existing, isActive: false, updatedAt: new Date().toISOString() })
  )
}

export const bulkImportProducts = async (shopId, rows) => {
  const now = new Date().toISOString()
  const existing = await getAllByShop('products', shopId)
  const existingNames = new Set(existing.map((p) => p.name.toLowerCase()))
  let added = 0
  let skipped = 0

  const db = await openDb()
  await new Promise((resolve, reject) => {
    const tx = db.transaction('products', 'readwrite')
    const store = tx.objectStore('products')
    for (const row of rows) {
      const name = String(row.name || '').trim()
      if (!name || existingNames.has(name.toLowerCase())) {
        skipped++
        continue
      }
      existingNames.add(name.toLowerCase())
      store.add({
        shopId: Number(shopId),
        name,
        category: String(row.category || 'General').trim(),
        sku: String(row.sku || '').trim(),
        unit: String(row.unit || 'piece').trim(),
        defaultPrice: Number(row.defaultPrice || 0),
        gstRate: Number(row.gstRate || 0),
        stock: row.stock !== undefined && row.stock !== '' ? Number(row.stock) : null,
        lowStockThreshold: 5,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      })
      added++
    }
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  return { added, skipped }
}

// ======================================================
// BILLS + HOLD BILLS + STOCK UPDATE
// ======================================================
export const getBillsByShop = async (shopId) => {
  const bills = await getAllByShop('bills', shopId)
  return bills.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
}

export const getNextBillNumber = async (shopId, billDate = getTodayDate()) => {
  const bills = await getAllByShop('bills', shopId)
  const todays = bills.filter((b) => b.billDate === billDate)
  if (todays.length === 0) return 1
  return Math.max(...todays.map((b) => Number(b.billNumber || 0))) + 1
}

export const createBillRecord = async (shopId, payload, shopPrefix = 'QS') => {
  const billDate = getTodayDate()
  const billTime = getCurrentTime()
  const billNumber = await getNextBillNumber(shopId, billDate)
  const billCode = `${shopPrefix || 'QS'}-${billDate.replace(/-/g, '').slice(2)}-${String(
    billNumber
  ).padStart(3, '0')}`

  const items = (payload.items || []).map((item) => {
    const price = Number(item.price || 0)
    const quantity = Number(item.quantity || 1)
    return {
      productId: item.productId || null,
      name: item.name.trim(),
      unit: item.unit || 'piece',
      price,
      quantity,
      amount: Number((price * quantity).toFixed(2)),
    }
  })

  if (items.length === 0) throw new Error('Add at least one item to bill')

  const subtotal = items.reduce((sum, i) => sum + i.amount, 0)
  const discountRaw = Number(payload.discount || 0)
  const discountType = payload.discountType === 'percent' ? 'percent' : 'flat'
  const discountAmount =
    discountType === 'percent'
      ? Math.min(subtotal, (subtotal * discountRaw) / 100)
      : Math.min(subtotal, discountRaw)

  const taxable = Math.max(0, subtotal - discountAmount)
  const tax = Number(payload.tax || 0)
  const taxAmount = Number(((taxable * tax) / 100).toFixed(2))
  const total = Number((taxable + taxAmount).toFixed(2))

  const advancePaid =
    payload.advancePaid !== '' && payload.advancePaid !== undefined && payload.advancePaid !== null
      ? Math.min(total, Math.max(0, Number(payload.advancePaid)))
      : payload.paymentMethod === 'credit'
      ? 0
      : total
  const balanceDue = Number(Math.max(0, total - advancePaid).toFixed(2))

  const now = new Date().toISOString()
  const billRecord = {
    shopId: Number(shopId),
    billNumber,
    billCode,
    billDate,
    billTime,
    customerName: (payload.customerName || '').trim(),
    customerPhone: (payload.customerPhone || '').trim(),
    items,
    subtotal: Number(subtotal.toFixed(2)),
    discount: Number(discountAmount.toFixed(2)),
    discountType,
    tax,
    taxAmount,
    total,
    advancePaid: Number(advancePaid.toFixed(2)),
    balanceDue,
    paymentMethod: payload.paymentMethod || 'cash',
    status: 'completed',
    createdBy: payload.createdBy || 'admin',
    createdAt: now,
    updatedAt: now,
  }

  const db = await openDb()
  const id = await new Promise((resolve, reject) => {
    const tx = db.transaction(['bills', 'products'], 'readwrite')
    const billStore = tx.objectStore('bills')
    const prodStore = tx.objectStore('products')

    const addReq = billStore.add(billRecord)
    let newId = null
    addReq.onsuccess = () => {
      newId = addReq.result
    }

    // Deduct stock for tracked products atomically
    for (const item of items) {
      if (!item.productId) continue
      const pReq = prodStore.get(Number(item.productId))
      pReq.onsuccess = () => {
        const prod = pReq.result
        if (prod && prod.stock !== null && prod.stock !== undefined) {
          prodStore.put({
            ...prod,
            stock: Math.max(0, Number(prod.stock) - item.quantity),
            updatedAt: now,
          })
        }
      }
    }

    tx.oncomplete = () => resolve(newId)
    tx.onerror = () => reject(tx.error)
  })

  return { ...billRecord, id }
}

export const settleBillBalance = async (billId) => {
  const bill = await txRequest('bills', 'readonly', (s) => s.get(Number(billId)))
  if (!bill) throw new Error('Bill not found')
  const updated = {
    ...bill,
    advancePaid: bill.total,
    balanceDue: 0,
    updatedAt: new Date().toISOString(),
  }
  await txRequest('bills', 'readwrite', (s) => s.put(updated))
  return updated
}

export const voidBillRecord = async (billId) => {
  const bill = await txRequest('bills', 'readonly', (s) => s.get(Number(billId)))
  if (!bill) throw new Error('Bill not found')
  const updated = {
    ...bill,
    status: 'void',
    updatedAt: new Date().toISOString(),
  }
  await txRequest('bills', 'readwrite', (s) => s.put(updated))
  return updated
}

// Held / Parked bills
export const getHeldBillsByShop = async (shopId) => getAllByShop('held_bills', shopId)

export const saveHeldBill = async (shopId, draft) => {
  const record = {
    shopId: Number(shopId),
    label: draft.customerName?.trim() || `Hold #${new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`,
    customerName: draft.customerName || '',
    customerPhone: draft.customerPhone || '',
    items: draft.items || [],
    discount: draft.discount || 0,
    discountType: draft.discountType || 'flat',
    tax: draft.tax || 0,
    advancePaid: draft.advancePaid ?? '',
    paymentMethod: draft.paymentMethod || 'cash',
    createdAt: new Date().toISOString(),
  }
  const id = await txRequest('held_bills', 'readwrite', (s) => s.add(record))
  return { ...record, id }
}

export const deleteHeldBill = async (heldId) =>
  txRequest('held_bills', 'readwrite', (s) => s.delete(Number(heldId)))

// ======================================================
// BACKUP & RESTORE (₹0 Data Protection)
// ======================================================
export const exportFullBackup = async () => {
  const data = {}
  for (const storeName of STORES) {
    data[storeName] = await getAllRecords(storeName)
  }
  return {
    app: 'QuickSlip',
    version: 1,
    exportedAt: new Date().toISOString(),
    data,
  }
}

export const restoreFullBackup = async (backupJson) => {
  if (!backupJson || backupJson.app !== 'QuickSlip' || !backupJson.data) {
    throw new Error('Invalid QuickSlip backup file')
  }
  const db = await openDb()
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORES, 'readwrite')
    for (const storeName of STORES) {
      const store = tx.objectStore(storeName)
      store.clear()
      const rows = backupJson.data[storeName] || []
      for (const row of rows) {
        store.put(row)
      }
    }
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

// ======================================================
// DEMO SEED DATA (1-Click Instant Test)
// ======================================================
export const seedDemoWorkspace = async () => {
  const existingShops = await getAllShops()
  const existingDemo = existingShops.find((s) => s.shopCode === 'QSDEMO')
  if (existingDemo) {
    const users = await getAllByShop('users', existingDemo.id)
    const admin = users.find((u) => u.role === 'admin') || users[0]
    return { shop: existingDemo, user: sanitizeUser(admin) }
  }

  const { shop, user } = await createShopAndAdmin({
    licenseKey: 'QS-DEMO-SANDBOX',
    shopName: 'Kaveri Fresh Mart',
    ownerName: 'QuickSlip Demo Owner',
    phone: '9876543210',
    address: '42, Anna Salai, Chennai - 600002',
    gstNumber: '33AAACQ1234F1Z5',
    upiId: 'kaverimart@okaxis',
    username: 'demo_admin',
    password: 'demo1234',
    pin: '1234',
    skipServerActivation: true,
  })

  await updateShopSettings(shop.id, { shopCode: 'QSDEMO' })

  const sampleProducts = [
    { name: 'Ponni Boiled Rice 5kg', category: 'Groceries', sku: 'GR001', unit: 'pack', defaultPrice: 360, gstRate: 0, stock: 40 },
    { name: 'Idly Dosa Batter 1kg', category: 'Fresh', sku: 'FR002', unit: 'pack', defaultPrice: 65, gstRate: 0, stock: 25 },
    { name: 'Filter Coffee Powder 250g', category: 'Beverages', sku: 'BV003', unit: 'pack', defaultPrice: 145, gstRate: 5, stock: 18 },
    { name: 'Cold Pressed Gingelly Oil 1L', category: 'Oils', sku: 'OL004', unit: 'litre', defaultPrice: 410, gstRate: 5, stock: 12 },
    { name: 'Aavin Full Cream Milk 500ml', category: 'Dairy', sku: 'DR005', unit: 'pack', defaultPrice: 30, gstRate: 0, stock: 50 },
    { name: 'Toor Dal Premium 1kg', category: 'Groceries', sku: 'GR006', unit: 'kg', defaultPrice: 175, gstRate: 0, stock: 30 },
    { name: 'Masala Tea Dust 250g', category: 'Beverages', sku: 'BV007', unit: 'pack', defaultPrice: 110, gstRate: 5, stock: 22 },
    { name: 'Country Eggs (Pack of 6)', category: 'Fresh', sku: 'FR008', unit: 'dozen', defaultPrice: 60, gstRate: 0, stock: 4 },
  ]

  const savedProducts = []
  for (const p of sampleProducts) {
    savedProducts.push(await saveProduct(shop.id, p))
  }

  // Create 2 sample bills for instant dashboard data
  await createBillRecord(
    shop.id,
    {
      customerName: 'Karthik Raja',
      customerPhone: '9840011223',
      items: [
        { productId: savedProducts[0].id, name: savedProducts[0].name, unit: 'pack', price: 360, quantity: 1 },
        { productId: savedProducts[2].id, name: savedProducts[2].name, unit: 'pack', price: 145, quantity: 2 },
      ],
      discount: 20,
      discountType: 'flat',
      tax: 5,
      paymentMethod: 'upi',
      createdBy: 'demo_admin',
    },
    'QS'
  )

  await createBillRecord(
    shop.id,
    {
      customerName: 'Meena Sundaram',
      customerPhone: '9790055441',
      items: [
        { productId: savedProducts[3].id, name: savedProducts[3].name, unit: 'litre', price: 410, quantity: 1 },
        { productId: savedProducts[5].id, name: savedProducts[5].name, unit: 'kg', price: 175, quantity: 1 },
      ],
      discount: 0,
      discountType: 'flat',
      tax: 0,
      advancePaid: 400,
      paymentMethod: 'cash',
      createdBy: 'demo_admin',
    },
    'QS'
  )

  const updatedShop = await getShopById(shop.id)
  return { shop: updatedShop, user }
}
