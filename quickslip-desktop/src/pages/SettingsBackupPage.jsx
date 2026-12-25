import { useEffect, useState } from 'react'
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  FolderOpen,
  HardDrive,
  KeyRound,
  Lock,
  Moon,
  RefreshCw,
  Save,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Upload,
} from 'lucide-react'
import {
  APP_VERSION,
  auditLicenseSecurity,
  backupDatabaseWithDialog,
  getStorageInfo,
  openBillsFolder,
  restoreDatabaseWithDialog,
  updateShopSettings,
  verifyAdminPassword,
} from '../api/desktopApi'
import { compressImageToDataUrl } from '../utils/format'

export default function SettingsBackupPage({
  shop,
  prefs,
  updateInfo,
  onCheckUpdate,
  onInstallUpdate,
  updatingPct,
  onPrefsUpdated,
  onShopUpdated,
}) {
  const [storageInfo, setStorageInfo] = useState(null)
  const [form, setForm] = useState({
    shopName: shop.shopName || '',
    ownerName: shop.ownerName || '',
    phone: shop.phone || '',
    phone2: shop.phone2 || '',
    address: shop.address || '',
    gstNumber: shop.gstNumber || '',
    upiId: shop.upiId || '',
    tagline: shop.tagline || '',
    receiptFooter: shop.receiptFooter || '',
    billPrefix: shop.billPrefix || 'QS',
    defaultPaperSize: shop.defaultPaperSize || '80mm',
    logo: shop.logo || '',
  })
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [checkingUpdate, setCheckingUpdate] = useState(false)
  const [updateMsg, setUpdateMsg] = useState('')

  const [licenseUnlocked, setLicenseUnlocked] = useState(false)
  const [showPassPrompt, setShowPassPrompt] = useState(false)
  const [adminPassInput, setAdminPassInput] = useState('')
  const [licensePassError, setLicensePassError] = useState('')
  const [copiedKey, setCopiedKey] = useState(false)
  const [auditLoading, setAuditLoading] = useState(false)
  const [auditReport, setAuditReport] = useState(null)

  useEffect(() => {
    getStorageInfo().then(setStorageInfo).catch(() => {})
  }, [])

  useEffect(() => {
    if (!licenseUnlocked) return
    const timer = setTimeout(() => {
      setLicenseUnlocked(false)
    }, 45000)
    return () => clearTimeout(timer)
  }, [licenseUnlocked])

  const handleRevealLicense = async (e) => {
    e.preventDefault()
    setLicensePassError('')
    try {
      const ok = await verifyAdminPassword(shop.id, adminPassInput)
      if (!ok) {
        setLicensePassError('Incorrect Admin password.')
        return
      }
      setLicenseUnlocked(true)
      setShowPassPrompt(false)
      setAdminPassInput('')
    } catch (err) {
      setLicensePassError(typeof err === 'string' ? err : err.message || 'Verification failed')
    }
  }

  const handleAuditSecurity = async () => {
    setAuditLoading(true)
    setLicensePassError('')
    try {
      const res = await auditLicenseSecurity({
        licenseKey: shop.licenseKey,
        deviceId: shop.boundDeviceId || storageInfo?.deviceId,
        pcName: storageInfo?.pcName || '',
        shopName: shop.shopName,
      })
      setAuditReport(res)
    } catch (err) {
      setAuditReport({ authorized: false, message: err.message || 'Audit failed.' })
    } finally {
      setAuditLoading(false)
    }
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setError('')
    const trimmedUpi = form.upiId.trim()
    if (trimmedUpi && !trimmedUpi.includes('@')) {
      setError('Invalid UPI ID format — must contain "@" (e.g. myshop@okaxis or 9876543210@ybl).')
      return
    }
    try {
      const updated = await updateShopSettings(shop.id, { ...form, upiId: trimmedUpi })
      onShopUpdated(updated)
      setNotice('Shop & receipt settings saved to disk SQLite!')
      setTimeout(() => setNotice(''), 2500)
    } catch (err) {
      setError(typeof err === 'string' ? err : err.message || 'Failed to update settings')
    }
  }

  const updatePref = async (patch) => {
    try {
      await onPrefsUpdated({ ...prefs, ...patch })
      setNotice('Preference saved!')
      setTimeout(() => setNotice(''), 1800)
    } catch (err) {
      setError(typeof err === 'string' ? err : err.message || 'Failed to save preference')
    }
  }

  const handleLogoUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const dataUrl = await compressImageToDataUrl(file, 200)
      setForm((prev) => ({ ...prev, logo: dataUrl }))
    } catch (err) {
      setError(err.message)
    }
  }

  const handleDiskBackup = async () => {
    setError('')
    try {
      const savedPath = await backupDatabaseWithDialog()
      if (savedPath) {
        setNotice(`SQLite backup saved to: ${savedPath}`)
      }
    } catch (err) {
      setError(typeof err === 'string' ? err : err.message || 'Backup failed')
    }
  }

  const handleDiskRestore = async () => {
    setError('')
    try {
      const ok = await restoreDatabaseWithDialog()
      if (ok) {
        setNotice('Database restored! Reloading QuickSlip...')
        setTimeout(() => window.location.reload(), 1000)
      }
    } catch (err) {
      setError(typeof err === 'string' ? err : err.message || 'Restore failed')
    }
  }

  return (
    <div className="space-y-5">
      {/* Reference-style Shop Profile Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#2C2621] bg-[#141413] p-6 text-white shadow-xs">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold text-[#E6B86A]">
            <Sparkles className="h-3.5 w-3.5 text-[#EA580C]" />
            Shop Profile
          </span>
          <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight">
            {form.shopName || shop.shopName}
          </h1>
          <p className="mt-0.5 text-xs text-stone-400">
            Owner: {form.ownerName || shop.ownerName} • Ph: {form.phone || shop.phone}
          </p>
        </div>

        <div className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-right">
          <div className="text-[10px] font-bold tracking-widest text-[#D4A359] uppercase">
            Your QuickSlip Shop Code
          </div>
          <div className="mt-0.5 font-mono text-base font-extrabold text-white">
            {shop.shopCode}
          </div>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800">
          {notice}
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-8">
          {/* App & Billing Preferences */}
          <div className="rounded-2xl border border-[#E9DFD3] bg-white p-5 shadow-xs">
            <div className="mb-4 flex items-center gap-2 border-b border-[#F1E8DC] pb-3">
              <SlidersHorizontal className="h-5 w-5 text-[#EA580C]" />
              <div>
                <h2 className="text-base font-extrabold text-[#141413]">
                  App &amp; Billing Preferences
                </h2>
                <p className="text-xs text-stone-500">
                  Instant toggles saved permanently in local SQLite
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex items-center justify-between rounded-xl border border-[#E9DFD3] bg-[#FAF7F2] p-3.5">
                <div>
                  <div className="text-xs font-extrabold text-[#141413]">Appearance Theme</div>
                  <div className="text-[11px] text-stone-500">
                    {prefs?.theme === 'dark' ? 'Obsidian Dark Mode' : 'Warm Porcelain Light'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updatePref({ theme: prefs?.theme === 'dark' ? 'light' : 'dark' })
                  }
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    prefs?.theme === 'dark'
                      ? 'bg-[#EA580C] text-white'
                      : 'bg-[#141413] text-white'
                  }`}
                >
                  {prefs?.theme === 'dark' ? (
                    <>
                      <Sun className="h-3.5 w-3.5" /> Light
                    </>
                  ) : (
                    <>
                      <Moon className="h-3.5 w-3.5" /> Dark
                    </>
                  )}
                </button>
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#E9DFD3] bg-[#FAF7F2] p-3.5">
                <div className="pr-2">
                  <div className="text-xs font-extrabold text-[#141413]">
                    Auto-Open WhatsApp on PDF
                  </div>
                  <div className="text-[11px] text-stone-500">
                    {prefs?.autoOpenWhatsapp
                      ? 'Copies PDF & opens WhatsApp automatically'
                      : 'Only copies PDF to clipboard'}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(prefs?.autoOpenWhatsapp)}
                  onChange={(e) => updatePref({ autoOpenWhatsapp: e.target.checked })}
                  className="h-4 w-4 accent-[#EA580C]"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#E9DFD3] bg-[#FAF7F2] p-3.5">
                <div className="pr-2">
                  <div className="text-xs font-extrabold text-[#141413]">
                    Auto-Open Receipt After Save
                  </div>
                  <div className="text-[11px] text-stone-500">
                    {prefs?.autoOpenReceipt !== false
                      ? 'Opens Print / WhatsApp modal after bill'
                      : 'Rapid counter mode (use Open Receipt)'}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={prefs?.autoOpenReceipt !== false}
                  onChange={(e) => updatePref({ autoOpenReceipt: e.target.checked })}
                  className="h-4 w-4 accent-[#EA580C]"
                />
              </label>

              <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E9DFD3] bg-[#FAF7F2] p-3.5">
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(prefs?.posBeep)}
                    onChange={(e) => updatePref({ posBeep: e.target.checked })}
                    className="h-4 w-4 accent-[#EA580C]"
                  />
                  <div>
                    <div className="text-xs font-extrabold text-[#141413]">POS Beep</div>
                    <div className="text-[10px] text-stone-500">On item add</div>
                  </div>
                </label>

                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold text-stone-600">Default GST:</span>
                  <select
                    value={Number(prefs?.defaultGst || 0)}
                    onChange={(e) => updatePref({ defaultGst: Number(e.target.value) })}
                    className="rounded-lg border border-[#E5D7C6] bg-white px-2 py-1 text-xs font-bold outline-none"
                  >
                    {[0, 5, 12, 18, 28].map((r) => (
                      <option key={r} value={r}>
                        {r}%
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Receipt Information & Shop Details */}
          <form
            onSubmit={handleSave}
            className="space-y-4 rounded-2xl border border-[#E9DFD3] bg-white p-5 shadow-xs"
          >
            <div className="flex items-center justify-between border-b border-[#F1E8DC] pb-3">
              <div>
                <h2 className="text-base font-extrabold text-[#141413]">Receipt Information</h2>
                <p className="text-xs text-stone-500">
                  Printed at the top &amp; bottom of 58mm, 80mm, and A4 receipts
                </p>
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#EA580C] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#C2410C]"
              >
                <Save className="h-4 w-4" />
                Save Changes
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-600">Shop Name *</label>
                <input
                  type="text"
                  required
                  value={form.shopName}
                  onChange={(e) => setForm({ ...form, shopName: e.target.value })}
                  className="w-full rounded-xl border border-[#E5D7C6] px-3 py-2 text-sm outline-none focus:border-[#EA580C]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-600">Owner Name *</label>
                <input
                  type="text"
                  required
                  value={form.ownerName}
                  onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                  className="w-full rounded-xl border border-[#E5D7C6] px-3 py-2 text-sm outline-none focus:border-[#EA580C]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-600">
                  Primary Phone *
                </label>
                <input
                  type="text"
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full rounded-xl border border-[#E5D7C6] px-3 py-2 text-sm outline-none focus:border-[#EA580C]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-600">
                  Secondary Phone
                </label>
                <input
                  type="text"
                  value={form.phone2}
                  onChange={(e) => setForm({ ...form, phone2: e.target.value })}
                  className="w-full rounded-xl border border-[#E5D7C6] px-3 py-2 text-sm outline-none focus:border-[#EA580C]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-600">GSTIN</label>
                <input
                  type="text"
                  value={form.gstNumber}
                  onChange={(e) => setForm({ ...form, gstNumber: e.target.value })}
                  className="w-full rounded-xl border border-[#E5D7C6] px-3 py-2 text-sm uppercase outline-none focus:border-[#EA580C]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-600">
                  UPI ID (e.g. name@okaxis — Auto QR)
                </label>
                <input
                  type="text"
                  value={form.upiId}
                  onChange={(e) => setForm({ ...form, upiId: e.target.value })}
                  placeholder="merchant@okaxis"
                  className="w-full rounded-xl border border-[#E5D7C6] px-3 py-2 text-sm outline-none focus:border-[#EA580C]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-600">Bill Prefix</label>
                <input
                  type="text"
                  maxLength={6}
                  value={form.billPrefix}
                  onChange={(e) => setForm({ ...form, billPrefix: e.target.value.toUpperCase() })}
                  className="w-full rounded-xl border border-[#E5D7C6] px-3 py-2 text-sm uppercase outline-none focus:border-[#EA580C]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-600">
                  Default Receipt Paper Size
                </label>
                <select
                  value={form.defaultPaperSize}
                  onChange={(e) => setForm({ ...form, defaultPaperSize: e.target.value })}
                  className="w-full rounded-xl border border-[#E5D7C6] px-3 py-2 text-sm outline-none focus:border-[#EA580C]"
                >
                  <option value="80mm">80mm Thermal Roll</option>
                  <option value="58mm">58mm Mini Thermal Roll</option>
                  <option value="a4">A4 Full Office Invoice</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-bold text-stone-600">Shop Tagline</label>
                <input
                  type="text"
                  value={form.tagline}
                  onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                  placeholder="Quality Products • Honest Pricing"
                  className="w-full rounded-xl border border-[#E5D7C6] px-3 py-2 text-sm outline-none focus:border-[#EA580C]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-bold text-stone-600">Shop Address</label>
                <textarea
                  rows={2}
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full rounded-xl border border-[#E5D7C6] px-3 py-2 text-sm outline-none focus:border-[#EA580C]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-bold text-stone-600">
                  Receipt Footer Message
                </label>
                <input
                  type="text"
                  value={form.receiptFooter}
                  onChange={(e) => setForm({ ...form, receiptFooter: e.target.value })}
                  className="w-full rounded-xl border border-[#E5D7C6] px-3 py-2 text-sm outline-none focus:border-[#EA580C]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-bold text-stone-600">
                  Shop Branding / Receipt Logo
                </label>
                <div className="flex items-center gap-3">
                  {form.logo && (
                    <img
                      src={form.logo}
                      alt="Logo"
                      className="h-12 w-12 rounded-xl border border-[#E5D7C6] bg-white object-contain p-1"
                    />
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    className="text-xs text-stone-600 file:mr-3 file:rounded-lg file:border-0 file:bg-[#FBF5EA] file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-[#9A6B2F] hover:file:bg-amber-100"
                  />
                  {form.logo && (
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, logo: '' })}
                      className="text-xs font-bold text-rose-600 hover:underline"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </div>
          </form>
        </div>

        {/* Right Side: License, Backup & Auto-Update */}
        <div className="space-y-4 lg:col-span-4">
          <div className="rounded-2xl border border-[#E9DFD3] bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-extrabold text-[#141413]">
                <KeyRound className="h-4 w-4 text-[#EA580C]" />
                1-PC Hardware License
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                <Lock className="h-3 w-3" />
                Private
              </span>
            </div>

            <div className="mt-3 space-y-2.5 rounded-xl border border-[#E9DFD3] bg-[#FAF7F2] p-3 text-xs">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-stone-500">License Key:</span>
                  {licenseUnlocked ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(shop.licenseKey)
                          setCopiedKey(true)
                          setTimeout(() => setCopiedKey(false), 1800)
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#EA580C] hover:underline"
                      >
                        {copiedKey ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                        {copiedKey ? 'Copied' : 'Copy'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setLicenseUnlocked(false)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-stone-500 hover:text-[#141413]"
                      >
                        <EyeOff className="h-3 w-3" /> Hide
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setShowPassPrompt((v) => !v)
                        setLicensePassError('')
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#EA580C] hover:underline"
                    >
                      <Eye className="h-3 w-3" /> Reveal (Admin Pass)
                    </button>
                  )}
                </div>
                <div className="mt-0.5 font-mono font-extrabold text-[#9A6B2F]">
                  {licenseUnlocked ? shop.licenseKey : 'QS-••••-••••-••••'}
                </div>
              </div>

              {showPassPrompt && !licenseUnlocked && (
                <form
                  onSubmit={handleRevealLicense}
                  className="space-y-2 rounded-lg border border-[#E5D7C6] bg-white p-2.5"
                >
                  <label className="block text-[11px] font-bold text-stone-700">
                    Enter Admin Password to view key:
                  </label>
                  <input
                    type="password"
                    required
                    autoFocus
                    value={adminPassInput}
                    onChange={(e) => setAdminPassInput(e.target.value)}
                    placeholder="Admin password"
                    className="w-full rounded-lg border border-[#E5D7C6] px-2.5 py-1.5 text-xs outline-none focus:border-[#EA580C]"
                  />
                  {licensePassError && (
                    <p className="text-[11px] font-bold text-rose-600">{licensePassError}</p>
                  )}
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setShowPassPrompt(false)
                        setAdminPassInput('')
                      }}
                      className="rounded-lg px-2.5 py-1 text-[11px] font-bold text-stone-500 hover:bg-stone-100"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="rounded-lg bg-[#141413] px-3 py-1 text-[11px] font-bold text-white hover:bg-[#EA580C]"
                    >
                      Verify &amp; Unlock
                    </button>
                  </div>
                </form>
              )}

              <div className="grid grid-cols-2 gap-2 border-t border-[#E9DFD3] pt-2">
                <div>
                  <span className="text-[10px] text-stone-500">Authorized PC Name:</span>
                  <div className="truncate font-mono text-[11px] font-bold text-[#141413]">
                    {storageInfo?.pcName || 'WINDOWS-PC'}
                  </div>
                </div>
                <div>
                  <span className="text-[10px] text-stone-500">Hardware ID:</span>
                  <div className="truncate font-mono text-[11px] font-bold text-[#141413]">
                    {shop.boundDeviceId || storageInfo?.deviceId}
                  </div>
                </div>
              </div>
            </div>

            {/* Online Registered PC & Unauthorized Attempt Checker */}
            {licenseUnlocked && (
              <div className="mt-3 space-y-2">
                <button
                  type="button"
                  disabled={auditLoading}
                  onClick={handleAuditSecurity}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#E5D7C6] bg-white py-2 text-xs font-bold text-[#141413] transition hover:bg-[#FBF5EA] disabled:opacity-50"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-[#EA580C]" />
                  {auditLoading
                    ? 'Checking Server Security...'
                    : 'Verify Bound PC & Intrusion Log'}
                </button>

                {auditReport && (
                  <div
                    className={`rounded-xl border p-2.5 text-[11px] ${
                      auditReport.authorized
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                        : 'border-rose-200 bg-rose-50 text-rose-800'
                    }`}
                  >
                    {auditReport.authorized ? (
                      <>
                        <div className="font-extrabold">
                          Verified PC: {auditReport.registeredPcName} ({auditReport.boundDeviceId})
                        </div>
                        {auditReport.blockedAttemptsCount > 0 ? (
                          <div className="mt-1 flex items-start gap-1 text-rose-700">
                            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            <span>
                              Warning: {auditReport.blockedAttemptsCount} blocked attempt(s) from
                              other PC(s) logged!
                            </span>
                          </div>
                        ) : (
                          <div className="mt-0.5 text-emerald-700">
                            No unauthorized PC copy attempts detected.
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="font-bold">{auditReport.message}</div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[#E9DFD3] bg-white p-5 shadow-xs">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-[#141413]">
              <HardDrive className="h-4 w-4 text-emerald-700" />
              SQLite Disk Backup Center
            </h2>
            <p className="mt-1 text-xs text-stone-500">
              All data writes atomically to disk with WAL + automatic 14-day rolling backups.
            </p>
            {storageInfo && (
              <div className="mt-3 space-y-1.5 rounded-xl border border-[#E9DFD3] bg-[#FAF7F2] p-3 font-mono text-[10px] text-stone-600">
                <div className="truncate" title={storageInfo.dbPath}>
                  DB: {storageInfo.dbPath}
                </div>
                <div>Rolling backups kept: {storageInfo.backupCount}</div>
              </div>
            )}

            <div className="mt-4 space-y-2">
              <button
                type="button"
                onClick={handleDiskBackup}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-extrabold text-white transition hover:bg-emerald-700"
              >
                <Download className="h-4 w-4" />
                Save .db Backup to Disk / USB
              </button>
              <button
                type="button"
                onClick={handleDiskRestore}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#E5D7C6] bg-[#FAF7F2] py-2.5 text-xs font-bold text-[#141413] transition hover:bg-[#FBF5EA]"
              >
                <Upload className="h-4 w-4 text-[#9A6B2F]" />
                Restore Database from .db File
              </button>
              <button
                type="button"
                onClick={() => openBillsFolder()}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#E5D7C6] bg-white py-2 text-xs font-bold text-[#9A6B2F] transition hover:bg-amber-50"
              >
                <FolderOpen className="h-4 w-4 text-[#EA580C]" />
                Open QuickSlip-Bills Folder
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E9DFD3] bg-white p-5 shadow-xs">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-[#141413]">
              <ShieldCheck className="h-4 w-4 text-[#EA580C]" />
              Software Updates (v{APP_VERSION})
            </h2>
            <p className="mt-1 text-xs text-stone-500">
              Your local bills, products &amp; license stay 100% safe across every update.
            </p>
            {updateMsg && (
              <div className="mt-2 rounded-lg bg-[#FBF5EA] px-3 py-2 text-xs font-bold text-[#9A6B2F]">
                {updateMsg}
              </div>
            )}
            <div className="mt-3 space-y-2">
              {updateInfo ? (
                <button
                  type="button"
                  disabled={updatingPct !== null}
                  onClick={onInstallUpdate}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#EA580C] py-2.5 text-xs font-extrabold text-white transition hover:bg-[#C2410C] disabled:opacity-60"
                >
                  <RefreshCw className={`h-4 w-4 ${updatingPct !== null ? 'animate-spin' : ''}`} />
                  {updatingPct !== null
                    ? `Downloading v${updateInfo.version} (${updatingPct}%)...`
                    : `Install v${updateInfo.version} & Restart`}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={checkingUpdate}
                  onClick={async () => {
                    setCheckingUpdate(true)
                    setUpdateMsg('')
                    try {
                      const res = await onCheckUpdate()
                      if (res?.available) {
                        setUpdateMsg(`v${res.version} found! Click Install & Restart.`)
                      } else if (res?.reason === 'browser_preview') {
                        setUpdateMsg('Auto-update checks run inside QuickSlip Desktop (.exe).')
                      } else {
                        setUpdateMsg(`You are on the latest version (v${APP_VERSION}).`)
                      }
                    } catch (err) {
                      setUpdateMsg(typeof err === 'string' ? err : err.message || 'Check failed')
                    } finally {
                      setCheckingUpdate(false)
                    }
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#E5D7C6] bg-[#FAF7F2] py-2.5 text-xs font-bold text-[#141413] transition hover:bg-[#FBF5EA] disabled:opacity-60"
                >
                  <RefreshCw className={`h-4 w-4 ${checkingUpdate ? 'animate-spin' : ''}`} />
                  {checkingUpdate ? 'Checking GitHub Releases...' : 'Check for Updates'}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
