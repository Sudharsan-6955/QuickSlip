import { useState } from 'react'
import { Download, ExternalLink, KeyRound, Save, ShieldCheck, Upload } from 'lucide-react'
import {
  WEBSITE_URL,
  exportFullBackup,
  restoreFullBackup,
  updateShopSettings,
} from '../db/quickslipDb'
import { compressImageToDataUrl } from '../utils/format'

export default function SettingsBackupPage({ shop, onShopUpdated }) {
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

  const handleSave = async (e) => {
    e.preventDefault()
    setError('')
    try {
      const updated = await updateShopSettings(shop.id, form)
      onShopUpdated(updated)
      setNotice('Shop & receipt settings updated!')
      setTimeout(() => setNotice(''), 2500)
    } catch (err) {
      setError(err.message || 'Failed to update settings')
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

  const handleDownloadBackup = async () => {
    const payload = await exportFullBackup()
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `QuickSlip-Backup-${new Date().toISOString().slice(0, 10)}.quickslip.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    setNotice('Full backup downloaded! Keep this file safe.')
    setTimeout(() => setNotice(''), 3000)
  }

  const handleRestoreBackup = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const parsed = JSON.parse(await file.text())
      await restoreFullBackup(parsed)
      setNotice('Backup restored! Reloading app...')
      setTimeout(() => window.location.reload(), 1000)
    } catch (err) {
      setError(err.message || 'Invalid backup file')
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      {/* Shop & Receipt Settings */}
      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-8"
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
            <label className="mb-1 block text-xs font-bold text-slate-600">Secondary Phone</label>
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
              UPI ID (Auto QR on Bills)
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
            <label className="mb-1 block text-xs font-bold text-slate-600">Default Paper Size</label>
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
            Upload Shop Logo (Auto-compressed)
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

      {/* Right Column: License + Offline Backup */}
      <div className="space-y-4 lg:col-span-4">
        <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-5">
          <div className="flex items-center gap-2 text-blue-800">
            <KeyRound className="h-5 w-5" />
            <h2 className="text-sm font-extrabold">Active 1-Shop License</h2>
          </div>
          <p className="mt-2 rounded-xl border border-blue-200 bg-white px-3 py-2 font-mono text-sm font-bold text-blue-900">
            {shop.licenseKey || 'QS-LOCAL'}
          </p>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            This license is bound to 1 shop only. Need QuickSlip for an extra branch or another
            shop?
          </p>
          <a
            href={`${WEBSITE_URL}/download`}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-700 py-2.5 text-xs font-bold text-white transition hover:bg-blue-800"
          >
            Buy Additional Shop License (₹2)
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2 text-emerald-700">
            <ShieldCheck className="h-5 w-5" />
            <h2 className="text-sm font-extrabold text-slate-900">Offline Data Safety Center</h2>
          </div>
          <p className="text-xs leading-relaxed text-slate-600">
            Export a daily backup file (`.quickslip.json`) so your bills, products &amp; shop logo
            stay safe even if browser cache is cleared or you change PCs.
          </p>

          <button
            type="button"
            onClick={handleDownloadBackup}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-700"
          >
            <Download className="h-4 w-4" />
            Download Full Backup (.json)
          </button>

          <label className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100">
            <Upload className="h-4 w-4 text-blue-700" />
            Restore From Backup File
            <input
              type="file"
              accept=".json,.quickslip.json"
              onChange={handleRestoreBackup}
              className="hidden"
            />
          </label>
        </div>
      </div>
    </div>
  )
}
