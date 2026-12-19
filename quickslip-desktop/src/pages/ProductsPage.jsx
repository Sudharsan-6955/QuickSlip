import { useEffect, useMemo, useState } from 'react'
import { Edit2, PackagePlus, Search, Trash2, Upload } from 'lucide-react'
import {
  bulkImportProducts,
  deleteProduct,
  getProductsByShop,
  saveProduct,
} from '../api/desktopApi'
import { formatINR } from '../utils/format'

const EMPTY_FORM = {
  id: null,
  name: '',
  category: 'General',
  sku: '',
  unit: 'piece',
  defaultPrice: '',
  gstRate: 0,
  stock: '',
  lowStockThreshold: 5,
}

export default function ProductsPage({ shop, isAdmin }) {
  const [products, setProducts] = useState([])
  const [search, setSearch] = useState('')
  const [form, setForm] = useState(EMPTY_FORM)
  const [showForm, setShowForm] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = async () => {
    const list = await getProductsByShop(shop.id)
    setProducts(list)
  }

  useEffect(() => {
    load()
  }, [shop.id])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return products
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q)
    )
  }, [products, search])

  const handleSave = async (e) => {
    e.preventDefault()
    setError('')
    try {
      await saveProduct(shop.id, form)
      setForm(EMPTY_FORM)
      setShowForm(false)
      setNotice('Product saved to SQLite disk database')
      setTimeout(() => setNotice(''), 2500)
      load()
    } catch (err) {
      setError(typeof err === 'string' ? err : err.message || 'Could not save product')
    }
  }

  const handleDelete = async (id) => {
    await deleteProduct(id)
    load()
  }

  const handleCsvImport = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const text = await file.text()
    const lines = text.split(/\r?\n/).filter((l) => l.trim())
    if (lines.length < 2) {
      setError('CSV needs header row + at least 1 product row (name,category,sku,unit,price,stock)')
      return
    }
    const headers = lines[0].split(',').map((h) => h.trim().toLowerCase())
    const rows = lines.slice(1).map((line) => {
      const cols = line.split(',').map((c) => c.trim())
      const obj = {}
      headers.forEach((h, idx) => {
        obj[h] = cols[idx] ?? ''
      })
      return {
        name: obj.name || obj.product || cols[0],
        category: obj.category || 'General',
        sku: obj.sku || obj.barcode || '',
        unit: obj.unit || 'piece',
        defaultPrice: obj.price || obj.defaultprice || obj.rate || 0,
        gstRate: obj.gst || obj.gstrate || 0,
        stock: obj.stock ?? '',
      }
    })
    const res = await bulkImportProducts(shop.id, rows)
    setNotice(`Imported ${res.added} products (${res.skipped} skipped)`)
    setTimeout(() => setNotice(''), 3500)
    e.target.value = ''
    load()
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900">Product Catalogue</h1>
          <p className="text-xs text-slate-500">
            {products.length} active products • Optional price, SKU/barcode &amp; stock tracking
          </p>
        </div>
        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100">
              <Upload className="h-4 w-4 text-blue-700" />
              Import CSV
              <input type="file" accept=".csv" onChange={handleCsvImport} className="hidden" />
            </label>
            <button
              type="button"
              onClick={() => {
                setForm(EMPTY_FORM)
                setShowForm(true)
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white transition hover:bg-blue-800"
            >
              <PackagePlus className="h-4 w-4" />
              Add Product
            </button>
          </div>
        )}
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700">
          {error}
        </div>
      )}

      {showForm && isAdmin && (
        <form
          onSubmit={handleSave}
          className="rounded-2xl border border-blue-200 bg-white p-5 shadow-xs"
        >
          <h2 className="mb-3 text-sm font-extrabold text-slate-900">
            {form.id ? 'Edit Product' : 'New Product'}
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Product Name *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Category</label>
              <input
                type="text"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">SKU / Barcode</label>
              <input
                type="text"
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Unit</label>
              <select
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600"
              >
                {['piece', 'kg', 'g', 'litre', 'ml', 'pack', 'box', 'dozen', 'meter'].map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">
                Default Price ₹ (0 = manual)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.defaultPrice}
                onChange={(e) => setForm({ ...form, defaultPrice: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">
                Stock Qty (blank = untracked)
              </label>
              <input
                type="number"
                min="0"
                step="0.1"
                value={form.stock}
                onChange={(e) => setForm({ ...form, stock: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-blue-700 px-5 py-2 text-xs font-bold text-white hover:bg-blue-800"
            >
              Save Product
            </button>
          </div>
        </form>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="relative mb-3 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by name, category or SKU..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-600 focus:bg-white"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm tabular-nums">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-2.5 pr-3">Product</th>
                <th className="py-2.5 pr-3">Category</th>
                <th className="py-2.5 pr-3">SKU</th>
                <th className="py-2.5 pr-3">Unit</th>
                <th className="py-2.5 pr-3 text-right">Default Price</th>
                <th className="py-2.5 pr-3 text-right">Stock</th>
                {isAdmin && <th className="py-2.5 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((p) => {
                const low = p.stock !== null && p.stock !== undefined && p.stock <= (p.lowStockThreshold ?? 5)
                return (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 font-bold text-slate-900">{p.name}</td>
                    <td className="py-2.5 pr-3 text-xs text-slate-600">{p.category}</td>
                    <td className="py-2.5 pr-3 font-mono text-xs text-slate-500">{p.sku || '-'}</td>
                    <td className="py-2.5 pr-3 text-xs text-slate-600">{p.unit}</td>
                    <td className="py-2.5 pr-3 text-right font-semibold">
                      {p.defaultPrice > 0 ? formatINR(p.defaultPrice) : 'Manual'}
                    </td>
                    <td className="py-2.5 pr-3 text-right">
                      {p.stock !== null && p.stock !== undefined ? (
                        <span
                          className={`rounded-md px-2 py-0.5 text-xs font-bold ${
                            low ? 'bg-rose-100 text-rose-700' : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {p.stock}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">Untracked</span>
                      )}
                    </td>
                    {isAdmin && (
                      <td className="py-2.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setForm({ ...p, stock: p.stock ?? '' })
                              setShowForm(true)
                            }}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
                            title="Edit"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(p.id)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            title="Delete"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                )
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-slate-500">
                    No products found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
