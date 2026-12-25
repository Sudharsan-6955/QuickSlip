import { invoke } from '@tauri-apps/api/core'
import { open, save } from '@tauri-apps/plugin-dialog'
import { check } from '@tauri-apps/plugin-updater'
import { relaunch } from '@tauri-apps/plugin-process'

export const APP_VERSION = '1.0.5'

export const isTauri = () => typeof window !== 'undefined' && Boolean(window.__TAURI_INTERNALS__)
export const WEBSITE_URL = import.meta.env.VITE_WEBSITE_URL || 'http://localhost:5174'
export const LICENSE_SERVER_URL = import.meta.env.VITE_API_URL || 'https://quickslip-api.quickslip-in.workers.dev'

export const getStorageInfo = async () => {
  if (!isTauri()) {
    return {
      dbPath: 'Browser Dev Preview (Use Tauri .exe for Disk SQLite)',
      backupDir: 'N/A in browser preview',
      backupCount: 0,
      deviceId: 'BROWSER-PREVIEW',
      pcName: 'BROWSER-PREVIEW',
    }
  }
  return invoke('get_storage_info')
}

export const getShopsSummary = async () => {
  if (!isTauri()) return []
  return invoke('get_shops_summary')
}

export const getShopById = async (shopId) => {
  if (!isTauri()) return null
  return invoke('get_shop_by_id', { shopId: Number(shopId) })
}

export const createShopAndAdmin = async (input) => {
  if (!isTauri()) {
    throw new Error('Desktop SQLite activation runs inside QuickSlip Desktop (.exe).')
  }
  return invoke('create_shop_and_admin', {
    input: {
      licenseKey: input.licenseKey,
      shopName: input.shopName,
      ownerName: input.ownerName,
      phone: input.phone,
      address: input.address,
      gstNumber: input.gstNumber || '',
      upiId: input.upiId || '',
      username: input.username,
      password: input.password,
      pin: input.pin || '1234',
      serverUrl: LICENSE_SERVER_URL,
      skipServerActivation: Boolean(input.skipServerActivation),
    },
  })
}

export const loginUser = async ({ username, password }) => {
  if (!isTauri()) {
    throw new Error('Use QuickSlip Desktop (.exe) or Demo preview.')
  }
  return invoke('login_user', { username, password })
}

export const verifyQuickPin = async (userId, pin) => {
  if (!isTauri()) return pin === '1234'
  return invoke('verify_quick_pin', { userId: Number(userId), pin })
}

export const updateShopSettings = async (shopId, updates) => {
  if (!isTauri()) return updates
  return invoke('update_shop_settings', { shopId: Number(shopId), updates })
}

export const getStaffByShop = async (shopId) => {
  if (!isTauri()) return []
  return invoke('get_staff_by_shop', { shopId: Number(shopId) })
}

export const createStaffAccount = async (shopId, { username, displayName, password, pin }) => {
  return invoke('create_staff_account', {
    shopId: Number(shopId),
    username,
    displayName: displayName || username,
    password,
    pin: pin || '1234',
  })
}

export const toggleStaffActive = async (userId, isActive) => {
  return invoke('toggle_staff_active', { userId: Number(userId), isActive: Boolean(isActive) })
}

export const verifyAdminPassword = async (shopId, password) => {
  if (!isTauri()) return true
  return invoke('verify_admin_password', { shopId: Number(shopId), password })
}

export const auditLicenseSecurity = async ({ licenseKey, deviceId, pcName, shopName }) => {
  const resp = await fetch(`${LICENSE_SERVER_URL}/api/license/audit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ licenseKey, deviceId, pcName, shopName }),
  })
  const data = await resp.json().catch(() => ({}))
  if (!resp.ok && !data.message) {
    throw new Error('Could not reach QuickSlip security server.')
  }
  return { ok: resp.ok, status: resp.status, ...data }
}

export const getProductsByShop = async (shopId) => {
  if (!isTauri()) return []
  return invoke('get_products_by_shop', { shopId: Number(shopId) })
}

export const saveProduct = async (shopId, product) => {
  return invoke('save_product', {
    shopId: Number(shopId),
    product: {
      id: product.id ? Number(product.id) : null,
      name: product.name,
      category: product.category || 'General',
      sku: product.sku || '',
      unit: product.unit || 'piece',
      defaultPrice: Number(product.defaultPrice || 0),
      gstRate: Number(product.gstRate || 0),
      stock:
        product.stock === '' || product.stock === null || product.stock === undefined
          ? null
          : Number(product.stock),
      lowStockThreshold: Number(product.lowStockThreshold ?? 5),
    },
  })
}

export const deleteProduct = async (productId) => {
  return invoke('delete_product', { productId: Number(productId) })
}

export const bulkImportProducts = async (shopId, rows) => {
  const formatted = rows.map((r) => ({
    id: null,
    name: String(r.name || ''),
    category: String(r.category || 'General'),
    sku: String(r.sku || ''),
    unit: String(r.unit || 'piece'),
    defaultPrice: Number(r.defaultPrice || 0),
    gstRate: Number(r.gstRate || 0),
    stock: r.stock !== '' && r.stock !== undefined && r.stock !== null ? Number(r.stock) : null,
    lowStockThreshold: 5,
  }))
  return invoke('bulk_import_products', { shopId: Number(shopId), rows: formatted })
}

export const getNextBillNumber = async (shopId) => {
  if (!isTauri()) return 1
  return invoke('get_next_bill_number', { shopId: Number(shopId) })
}

export const createBillRecord = async (shopId, payload, shopPrefix = 'QS') => {
  return invoke('create_bill_record', {
    shopId: Number(shopId),
    shopPrefix,
    payload: {
      customerName: payload.customerName || '',
      customerPhone: payload.customerPhone || '',
      items: (payload.items || []).map((i) => ({
        productId: i.productId ? Number(i.productId) : null,
        name: i.name,
        unit: i.unit || 'piece',
        price: Number(i.price || 0),
        quantity: Number(i.quantity || 1),
      })),
      discount: Number(payload.discount || 0),
      discountType: payload.discountType || 'flat',
      tax: Number(payload.tax || 0),
      advancePaid:
        payload.advancePaid !== '' && payload.advancePaid !== undefined && payload.advancePaid !== null
          ? Number(payload.advancePaid)
          : null,
      paymentMethod: payload.paymentMethod || 'cash',
      createdBy: payload.createdBy || 'admin',
    },
  })
}

export const getBillsByShop = async (shopId) => {
  if (!isTauri()) return []
  return invoke('get_bills_by_shop', { shopId: Number(shopId) })
}

export const settleBillBalance = async (billId) => {
  return invoke('settle_bill_balance', { billId: Number(billId) })
}

export const voidBillRecord = async (billId) => {
  return invoke('void_bill_record', { billId: Number(billId) })
}

export const getHeldBillsByShop = async (shopId) => {
  if (!isTauri()) return []
  return invoke('get_held_bills_by_shop', { shopId: Number(shopId) })
}

export const saveHeldBill = async (shopId, draft) => {
  return invoke('save_held_bill', {
    shopId: Number(shopId),
    draft: {
      customerName: draft.customerName || '',
      customerPhone: draft.customerPhone || '',
      items: draft.items || [],
      discount: Number(draft.discount || 0),
      discountType: draft.discountType || 'flat',
      tax: Number(draft.tax || 0),
      advancePaid: String(draft.advancePaid ?? ''),
      paymentMethod: draft.paymentMethod || 'cash',
    },
  })
}

export const deleteHeldBill = async (heldId) => {
  return invoke('delete_held_bill', { heldId: Number(heldId) })
}

export const getSalesReport = async (shopId, startDate = '', endDate = '') => {
  if (!isTauri()) {
    return {
      totalBills: 0,
      totalSales: 0,
      avgBill: 0,
      totalDiscount: 0,
      totalTax: 0,
      totalDue: 0,
      cashTotal: 0,
      upiTotal: 0,
      cardTotal: 0,
      creditTotal: 0,
      topProducts: [],
      dailySeries: [],
    }
  }
  return invoke('get_sales_report', {
    shopId: Number(shopId),
    startDate: startDate || null,
    endDate: endDate || null,
  })
}

export const backupDatabaseWithDialog = async () => {
  const destPath = await save({
    title: 'Save QuickSlip SQLite Backup',
    defaultPath: `QuickSlip-Backup-${new Date().toISOString().slice(0, 10)}.db`,
    filters: [{ name: 'QuickSlip SQLite Backup', extensions: ['db'] }],
  })
  if (!destPath) return null
  await invoke('backup_database_to_path', { destPath })
  return destPath
}

export const restoreDatabaseWithDialog = async () => {
  const selected = await open({
    title: 'Select QuickSlip SQLite Backup (.db)',
    multiple: false,
    filters: [{ name: 'QuickSlip SQLite Backup', extensions: ['db'] }],
  })
  if (!selected) return false
  const sourcePath = Array.isArray(selected) ? selected[0] : selected
  await invoke('restore_database_from_path', { sourcePath })
  return true
}

export const seedDemoWorkspace = async () => {
  return invoke('seed_demo_workspace')
}

export const openExternalUrl = async (url) => {
  if (!isTauri()) {
    window.open(url, '_blank', 'noopener,noreferrer')
    return
  }
  return invoke('open_external_url', { url })
}

export const saveAndCopyBillPdf = async (filename, pdfBase64) => {
  if (!isTauri()) {
    const link = document.createElement('a')
    link.href = pdfBase64
    link.download = filename
    link.click()
    return `Downloads/${filename} (Browser preview)`
  }
  return invoke('save_and_copy_bill_pdf', { filename, pdfBase64 })
}

export const DEFAULT_PREFERENCES = {
  theme: 'light',
  autoOpenWhatsapp: true,
  autoOpenReceipt: true,
  defaultGst: 0,
  posBeep: true,
}

const PREFS_LOCAL_KEY = 'quickslip_prefs_v1'

export const getAppPreferences = async () => {
  if (!isTauri()) {
    try {
      const raw = localStorage.getItem(PREFS_LOCAL_KEY)
      return raw ? { ...DEFAULT_PREFERENCES, ...JSON.parse(raw) } : DEFAULT_PREFERENCES
    } catch {
      return DEFAULT_PREFERENCES
    }
  }
  return invoke('get_app_preferences')
}

export const saveAppPreferences = async (prefs) => {
  const merged = { ...DEFAULT_PREFERENCES, ...prefs }
  if (!isTauri()) {
    localStorage.setItem(PREFS_LOCAL_KEY, JSON.stringify(merged))
    return merged
  }
  return invoke('save_app_preferences', { prefs: merged })
}

export const checkForAppUpdate = async () => {
  if (!isTauri()) {
    return { available: false, reason: 'browser_preview' }
  }
  const update = await check()
  if (!update) {
    return { available: false }
  }
  return {
    available: true,
    version: update.version,
    notes: update.body || '',
    downloadAndRestart: async (onProgress) => {
      let downloaded = 0
      let contentLength = 0
      await update.downloadAndInstall((event) => {
        if (event.event === 'Started') {
          contentLength = event.data.contentLength || 0
        } else if (event.event === 'Progress') {
          downloaded += event.data.chunkLength || 0
          if (onProgress && contentLength > 0) {
            onProgress(Math.min(100, Math.round((downloaded / contentLength) * 100)))
          }
        } else if (event.event === 'Finished' && onProgress) {
          onProgress(100)
        }
      })
      await relaunch()
    },
  }
}

export const getLoginHints = async () => {
  if (!isTauri()) return []
  return invoke('get_login_hints')
}

export const recoverAdminAccount = async ({ licenseKey, phone, newPassword, newPin }) => {
  if (!isTauri()) {
    throw new Error('Account recovery runs inside QuickSlip Desktop (.exe).')
  }
  return invoke('recover_admin_account', {
    licenseKey,
    phone,
    newPassword: newPassword || null,
    newPin: newPin || null,
  })
}

export const resetStaffCredentials = async (userId, newPassword, newPin) => {
  if (!isTauri()) {
    throw new Error('Credential reset runs inside QuickSlip Desktop (.exe).')
  }
  return invoke('reset_staff_credentials', {
    userId: Number(userId),
    newPassword,
    newPin: newPin || null,
  })
}

export const openBillsFolder = async () => {
  if (!isTauri()) return ''
  return invoke('open_bills_folder')
}
