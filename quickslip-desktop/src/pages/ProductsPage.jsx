import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  CheckCircle2,
  Download,
  Edit2,
  Package,
  PackagePlus,
  Search,
  Sparkles,
  Tag,
  Trash2,
  Upload,
} from 'lucide-react'
import {
  bulkImportProducts,
  deleteProduct,
  getProductsByShop,
  saveProduct,
} from '../api/desktopApi'
import { exportRowsToCsv, formatINR } from '../utils/format'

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

  const inStockCount = useMemo(
    () =>
      products.filter((p) => p.stock === null || p.stock === undefined || Number(p.stock) > 0)
        .length,
    [products]
  )

  const handleSave = async (e) => {
    e.preventDefault()
    setError('')
    try {
      await saveProduct(shop.id, form)
      setForm(EMPTY_FORM)
      setShowForm(false)
      setNotice('Product saved to disk SQLite database')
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

  const handleDownloadSampleCsv = () => {
    exportRowsToCsv(
      'QuickSlip-Sample-Products.csv',
      ['name', 'category', 'sku', 'unit', 'price', 'gst', 'stock'],
      [
        ['Basmati Rice 5kg', 'Grocery', 'GR001', 'bag', 540, 0, 25],
        ['Filter Coffee Powder 250g', 'Beverage', 'BV002', 'pack', 180, 5, 40],
        ['LED Bulb 9W Warm White', 'Electrical', 'EL003', 'piece', 95, 18, 60],
      ]
    )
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
    <div className="space-y-5">
      {/* Reference-style Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-[#FBF5EA] px-3 py-1 text-[11px] font-bold text-[#9A6B2F]">
            <Sparkles className="h-3.5 w-3.5 text-[#EA580C]" />
            Shop Catalogue
          </span>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#141413]">
            Product Management
          </h1>
          <p className="text-xs text-stone-500">
            Keep your everyday products and services organised for faster billing.
          </p>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadSampleCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5D7C6] bg-white px-3 py-2 text-xs font-bold text-[#9A6B2F] transition hover:bg-[#FBF5EA]"
            >
              <Download className="h-3.5 w-3.5" />
              Sample CSV
            </button>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#E5D7C6] bg-white px-3.5 py-2 text-xs font-bold text-[#141413] transition hover:bg-[#FBF5EA]">
              <Upload className="h-3.5 w-3.5 text-[#EA580C]" />
              Import CSV
              <input type="file" accept=".csv" onChange={handleCsvImport} className="hidden" />
            </label>
            <button
              type="button"
              onClick={() => {
                setForm(EMPTY_FORM)
                setShowForm(true)
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#141413] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#EA580C]"
            >
              <PackagePlus className="h-4 w-4" />
              Add Product
            </button>
          </div>
        )}
      </div>

      {/* 3 Reference KPI Cards */}
      <div className="qs-stagger-1 grid gap-4 md:grid-cols-3">
        <div className="flex items-center justify-between rounded-2xl border border-[#E9DFD3] bg-white p-5 shadow-xs">
          <div>
            <div className="text-[11px] font-bold tracking-wider text-stone-500 uppercase">
              Total Products
            </div>
            <div className="mt-1 text-2xl font-extrabold text-[#141413] tabular-nums">
              {products.length}
            </div>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FBF5EA] text-[#9A6B2F]">
            <Package className="h-5 w-5" />
          </span>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-[#E9DFD3] bg-white p-5 shadow-xs">
          <div>
            <div className="text-[11px] font-bold tracking-wider text-stone-500 uppercase">
              Active In Stock
            </div>
            <div className="mt-1 text-2xl font-extrabold text-[#141413] tabular-nums">
              {inStockCount}
            </div>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <CheckCircle2 className="h-5 w-5" />
          </span>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-[#2C2621] bg-[#141413] p-5 text-white shadow-xs">
          <div>
            <div className="text-[11px] font-bold tracking-wider text-[#D4A359] uppercase">
              Catalogue
            </div>
            <div className="mt-1 text-lg font-extrabold text-white">Ready for Billing</div>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-[#EA580C]">
            <Tag className="h-5 w-5" />
          </span>
        </div>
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

      {/* Catalogue Table Card or Empty State */}
      <div className="qs-stagger-2 rounded-2xl border border-[#E9DFD3] bg-white p-5 shadow-xs">
        {products.length === 0 ? (
          <div className="py-12 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FBF5EA] text-[#9A6B2F]">
              <Package className="h-6 w-6" />
            </div>
            <h3 className="text-base font-extrabold text-[#141413]">Your catalogue is empty</h3>
            <p className="mt-1 text-xs text-stone-500">
              Add the products or services you commonly bill customers for.
            </p>
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setForm(EMPTY_FORM)
                  setShowForm(true)
                }}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#EA580C] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#C2410C]"
              >
                <PackagePlus className="h-4 w-4" />
                Add First Product
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="relative mb-4 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by product name, category or SKU..."
                className="w-full rounded-xl border border-[#E5D7C6] bg-[#FAF7F2] py-2 pl-9 pr-3 text-sm outline-none focus:border-[#EA580C] focus:bg-white"
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm tabular-nums">
                <thead>
                  <tr className="border-b border-[#E9DFD3] text-[11px] font-bold uppercase text-stone-500">
                    <th className="py-2.5 pr-3">Product</th>
                    <th className="py-2.5 pr-3">Category</th>
                    <th className="py-2.5 pr-3">SKU</th>
                    <th className="py-2.5 pr-3">Unit</th>
                    <th className="py-2.5 pr-3 text-right">Price</th>
                    <th className="py-2.5 pr-3 text-right">Stock</th>
                    {isAdmin && <th className="py-2.5 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1E8DC]">
                  {filtered.map((p) => {
                    const outOfStock = p.stock !== null && p.stock !== undefined && p.stock <= 0
                    const lowStock =
                      p.stock !== null &&
                      p.stock !== undefined &&
                      !outOfStock &&
                      p.stock <= (p.lowStockThreshold ?? 5)
                    return (
                      <tr key={p.id} className="hover:bg-[#FAF7F2]">
                        <td className="py-2.5 pr-3 font-bold text-[#141413]">{p.name}</td>
                        <td className="py-2.5 pr-3 text-xs text-stone-600">{p.category}</td>
                        <td className="py-2.5 pr-3 font-mono text-xs text-[#9A6B2F]">
                          {p.sku || '—'}
                        </td>
                        <td className="py-2.5 pr-3 text-xs text-stone-600">{p.unit}</td>
                        <td className="py-2.5 pr-3 text-right font-extrabold text-[#EA580C]">
                          {p.defaultPrice > 0 ? formatINR(p.defaultPrice) : 'Manual'}
                        </td>
                        <td className="py-2.5 pr-3 text-right text-xs">
                          {p.stock === null || p.stock === undefined ? (
                            <span className="text-stone-400">Untracked</span>
                          ) : outOfStock ? (
                            <span className="rounded bg-rose-100 px-2 py-0.5 font-bold text-rose-700">
                              Out of Stock
                            </span>
                          ) : (
                            <span
                              className={`rounded px-2 py-0.5 font-bold ${
                                lowStock
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-emerald-50 text-emerald-700'
                              }`}
                            >
                              {p.stock} {lowStock ? '(Low)' : ''}
                            </span>
                          )}
                        </td>
                        {isAdmin && (
                          <td className="py-2.5 text-right">
                            <div className="inline-flex gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setForm({
                                    id: p.id,
                                    name: p.name,
                                    category: p.category || 'General',
                                    sku: p.sku || '',
                                    unit: p.unit || 'piece',
                                    defaultPrice: p.defaultPrice || '',
                                    gstRate: p.gstRate || 0,
                                    stock: p.stock ?? '',
                                    lowStockThreshold: p.lowStockThreshold ?? 5,
                                  })
                                  setShowForm(true)
                                }}
                                className="rounded-lg p-1.5 text-stone-500 hover:bg-[#FBF5EA] hover:text-[#EA580C]"
                              >
                                <Edit2 className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(p.id)}
                                className="rounded-lg p-1.5 text-stone-400 hover:bg-rose-50 hover:text-rose-600"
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
                      <td
                        colSpan={isAdmin ? 7 : 6}
                        className="py-8 text-center text-xs text-stone-500"
                      >
                        No products match your search query.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Add / Edit Modal */}
      {showForm &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSave}
            className="qs-animate-modal w-full max-w-lg space-y-3 rounded-2xl border border-[#E9DFD3] bg-white p-5 shadow-2xl"
          >
            <h2 className="text-base font-extrabold text-[#141413]">
              {form.id ? 'Edit Product' : 'Add New Product'}
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-bold text-stone-600">
                  Product Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-xl border border-[#E5D7C6] px-3 py-2 text-sm outline-none focus:border-[#EA580C]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-600">Category</label>
                <input
                  type="text"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full rounded-xl border border-[#E5D7C6] px-3 py-2 text-sm outline-none focus:border-[#EA580C]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-600">
                  SKU / Barcode
                </label>
                <input
                  type="text"
                  value={form.sku}
                  onChange={(e) => setForm({ ...form, sku: e.target.value })}
                  className="w-full rounded-xl border border-[#E5D7C6] px-3 py-2 font-mono text-sm outline-none focus:border-[#EA580C]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-600">
                  Selling Price (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.defaultPrice}
                  onChange={(e) => setForm({ ...form, defaultPrice: e.target.value })}
                  placeholder="Optional"
                  className="w-full rounded-xl border border-[#E5D7C6] px-3 py-2 text-sm outline-none focus:border-[#EA580C]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-600">Unit</label>
                <select
                  value={form.unit}
                  onChange={(e) => setForm({ ...form, unit: e.target.value })}
                  className="w-full rounded-xl border border-[#E5D7C6] px-3 py-2 text-sm outline-none focus:border-[#EA580C]"
                >
                  {['piece', 'kg', 'gram', 'litre', 'ml', 'box', 'pack', 'dozen'].map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-600">
                  Stock Quantity
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.stock}
                  onChange={(e) => setForm({ ...form, stock: e.target.value })}
                  placeholder="Leave blank if service"
                  className="w-full rounded-xl border border-[#E5D7C6] px-3 py-2 text-sm outline-none focus:border-[#EA580C]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-600">
                  Low Stock Alert Level
                </label>
                <input
                  type="number"
                  min="0"
                  value={form.lowStockThreshold}
                  onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })}
                  className="w-full rounded-xl border border-[#E5D7C6] px-3 py-2 text-sm outline-none focus:border-[#EA580C]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-xl border border-[#E5D7C6] px-4 py-2 text-xs font-bold text-stone-600 hover:bg-[#FAF7F2]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#EA580C] px-5 py-2 text-xs font-extrabold text-white hover:bg-[#C2410C]"
              >
                Save Product
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}
    </div>
  )
}
