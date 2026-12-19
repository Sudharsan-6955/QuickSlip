import { useEffect, useState } from 'react'
import {
  Download,
  HardDrive,
  KeyRound,
  Moon,
  RefreshCw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Upload,
} from 'lucide-react'
import {
  APP_VERSION,
  backupDatabaseWithDialog,
  getStorageInfo,
  restoreDatabaseWithDialog,
  updateShopSettings,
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

  useEffect(() => {
    getStorageInfo().then(setStorageInfo).catch(() => {})
  }, [])

  const handleSave = async (e) => {
    e.preventDefault()
    setError('')
    try {
      const updated = await updateShopSettings(shop.id, form)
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
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="space-y-5 lg:col-span-8">
        {/* Workable App Preferences Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3">
            <SlidersHorizontal className="h-5 w-5 text-blue-700" />
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                App &amp; Billing Preferences
              </h2>
              <p className="text-xs text-slate-500">
                Instant toggles saved permanently in local SQLite
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {/* Dark / Light Theme */}
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div>
                <div className="text-xs font-extrabold text-slate-900">Appearance Theme</div>
                <div className="text-[11px] text-slate-500">
                  {prefs?.theme === 'dark' ? 'Night Dark Mode' : 'Clean Office Light'}
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  updatePref({ theme: prefs?.theme === 'dark' ? 'light' : 'dark' })
                }
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  prefs?.theme === 'dark'
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-900 text-white'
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

            {/* Auto Open WhatsApp on PDF Copy */}
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="pr-2">
                <div className="text-xs font-extrabold text-slate-900">
                  Auto-Open WhatsApp on PDF
                </div>
                <div className="text-[11px] text-slate-500">
                  {prefs?.autoOpenWhatsapp
                    ? 'Copies PDF & opens WhatsApp chat automatically'
                    : 'Only copies PDF to clipboard (open manually)'}
                </div>
              </div>
              <input
                type="checkbox"
                checked={Boolean(prefs?.autoOpenWhatsapp)}
                onChange={(e) => updatePref({ autoOpenWhatsapp: e.target.checked })}
                className="h-4 w-4 accent-blue-700"
              />
            </label>

            {/* Auto Open Receipt after Save */}
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="pr-2">
                <div className="text-xs font-extrabold text-slate-900">
                  Auto-Open Receipt After Save
                </div>
                <div className="text-[11px] text-slate-500">
                  {prefs?.autoOpenReceipt !== false
                    ? 'Opens Print / WhatsApp modal after every bill'
                    : 'Rapid counter mode (use Last Receipt button)'}
                </div>
              </div>
              <input
                type="checkbox"
                checked={prefs?.autoOpenReceipt !== false}
                onChange={(e) => updatePref({ autoOpenReceipt: e.target.checked })}
                className="h-4 w-4 accent-blue-700"
              />
            </label>

            {/* POS Beep + Default GST */}
            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={Boolean(prefs?.posBeep)}
                  onChange={(e) => updatePref({ posBeep: e.target.checked })}
                  className="h-4 w-4 accent-blue-700"
                />
                <div>
                  <div className="text-xs font-extrabold text-slate-900">POS Beep</div>
                  <div className="text-[10px] text-slate-500">On item add</div>
                </div>
              </label>

              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold text-slate-600">Default GST:</span>
                <select
                  value={Number(prefs?.defaultGst || 0)}
                  onChange={(e) => updatePref({ defaultGst: Number(e.target.value) })}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-bold outline-none"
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

        {/* Shop & Receipt Form */}
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h1 className="text-lg font-extrabold text-slate-900">Shop &amp; Receipt Settings</h1>
              <p className="text-xs text-slate-500">
                Shop Code: <span className="font-mono font-semibold">{shop.shopCode}</span>
              </p>
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white transition hover:bg-blue-800"
            >
              <Save className="h-4 w-4" />
              Save Settings
            </button>
          </div>

          {notice && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-800">
              {notice}
            </div>
          )}
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-700">
              {error}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Shop Name *</label>
              <input
                type="text"
                required
                value={form.shopName}
                onChange={(e) => setForm({ ...form, shopName: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Owner Name *</label>
              <input
                type="text"
                required
                value={form.ownerName}
                onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Primary Phone *</label>
              <input
                type="text"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">
                Secondary Phone
              </label>
              <input
                type="text"
                value={form.phone2}
                onChange={(e) => setForm({ ...form, phone2: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">GSTIN</label>
              <input
                type="text"
                value={form.gstNumber}
                onChange={(e) => setForm({ ...form, gstNumber: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">
                UPI ID (e.g. name@okaxis — Auto QR)
              </label>
              <input
                type="text"
                value={form.upiId}
                onChange={(e) => setForm({ ...form, upiId: e.target.value })}
                placeholder="merchant@okaxis"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Bill Prefix</label>
              <input
                type="text"
                maxLength={6}
                value={form.billPrefix}
                onChange={(e) => setForm({ ...form, billPrefix: e.target.value.toUpperCase() })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">
                Default Paper Size
              </label>
              <select
                value={form.defaultPaperSize}
                onChange={(e) => setForm({ ...form, defaultPaperSize: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600"
              >
                <option value="80mm">80mm Thermal</option>
                <option value="58mm">58mm Thermal</option>
                <option value="a4">A4 Invoice</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-600">Shop Address *</label>
            <textarea
              rows={2}
              required
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Tagline</label>
              <input
                type="text"
                value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Receipt Footer</label>
              <input
                type="text"
                value={form.receiptFooter}
                onChange={(e) => setForm({ ...form, receiptFooter: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div className="flex items-center gap-4 pt-2">
            {form.logo && (
              <img
                src={form.logo}
                alt="Shop logo"
                className="h-14 w-14 rounded-xl border border-slate-200 object-contain p-1"
              />
            )}
            <label className="cursor-pointer rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100">
              Upload Shop Logo (Stored in Disk SQLite)
              <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
            </label>
            {form.logo && (
              <button
                type="button"
                onClick={() => setForm({ ...form, logo: '' })}
                className="text-xs font-bold text-rose-600"
              >
                Remove Logo
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="space-y-4 lg:col-span-4">
        <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-5 dark:bg-slate-800">
          <div className="flex items-center gap-2 text-blue-800 dark:text-blue-400">
            <KeyRound className="h-5 w-5" />
            <h2 className="text-sm font-extrabold">Hardware-Bound License</h2>
          </div>
          <p className="mt-2 rounded-xl border border-blue-200 bg-white px-3 py-2 font-mono text-sm font-bold text-blue-900">
            {shop.licenseKey}
          </p>
          <p className="mt-2 font-mono text-[11px] text-slate-600">
            Device ID: {shop.boundDeviceId}
          </p>
        </div>

        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2 text-emerald-700">
            <ShieldCheck className="h-5 w-5" />
            <h2 className="text-sm font-extrabold text-slate-900">SQLite Disk Backup Center</h2>
          </div>

          {storageInfo && (
            <div className="space-y-1 rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-[10px] text-slate-600">
              <div className="flex items-center gap-1.5 font-bold text-slate-800">
                <HardDrive className="h-3.5 w-3.5 text-blue-700" />
                Auto-Backups Saved: {storageInfo.backupCount} (14-day rolling)
              </div>
              <div className="truncate" title={storageInfo.dbPath}>
                DB: {storageInfo.dbPath}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleDiskBackup}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-700"
          >
            <Download className="h-4 w-4" />
            Save SQLite Backup (.db)
          </button>

          <button
            type="button"
            onClick={handleDiskRestore}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
          >
            <Upload className="h-4 w-4 text-blue-700" />
            Restore SQLite Backup (.db)
          </button>
        </div>

        {/* Software Auto-Updater Card */}
        <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-slate-900">Software Updates</h2>
            <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700">
              v{APP_VERSION}
            </span>
          </div>

          {updateInfo?.available ? (
            <button
              type="button"
              disabled={updatingPct !== null}
              onClick={onInstallUpdate}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 py-2.5 text-xs font-bold text-white transition hover:bg-blue-800 disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${updatingPct !== null ? 'animate-spin' : ''}`} />
              {updatingPct !== null
                ? `Downloading ${updatingPct}%...`
                : `Restart & Update to v${updateInfo.version}`}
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
                  if (!res?.available) {
                    setUpdateMsg('You are on the latest version!')
                  }
                } catch {
                  setUpdateMsg('Unable to check updates (offline or no release yet).')
                } finally {
                  setCheckingUpdate(false)
                }
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100 disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${checkingUpdate ? 'animate-spin' : ''}`} />
              {checkingUpdate ? 'Checking...' : 'Check for Updates'}
            </button>
          )}

          {updateMsg && <p className="text-[11px] font-semibold text-slate-500">{updateMsg}</p>}
        </div>
      </div>
    </div>
  )
}
