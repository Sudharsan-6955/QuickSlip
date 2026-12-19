import { useEffect, useMemo, useState } from 'react'
import {
  Banknote,
  CreditCard,
  PauseCircle,
  PlayCircle,
  Plus,
  Printer,
  QrCode,
  Search,
  Trash2,
  UserPlus,
  Wallet,
} from 'lucide-react'
import {
  createBillRecord,
  deleteHeldBill,
  getHeldBillsByShop,
  getNextBillNumber,
  getProductsByShop,
  saveHeldBill,
} from '../api/desktopApi'
import { formatINR, getTodayDate } from '../utils/format'
import { playPosBeep } from '../utils/beep'
import ReceiptPreviewModal from '../components/ReceiptPreviewModal'

export default function BillingPage({ shop, user, prefs }) {
  const [products, setProducts] = useState([])
  const [heldBills, setHeldBills] = useState([])
  const [nextNumber, setNextNumber] = useState(1)
  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('All')

  const [cart, setCart] = useState([])
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [discount, setDiscount] = useState(0)
  const [discountType, setDiscountType] = useState('flat')
  const [tax, setTax] = useState(Number(prefs?.defaultGst || 0))
  const [paymentMethod, setPaymentMethod] = useState('cash')
  const [advancePaid, setAdvancePaid] = useState('')

  const [customItem, setCustomItem] = useState({ name: '', price: '', quantity: 1 })
  const [saving, setSaving] = useState(false)
  const [statusMsg, setStatusMsg] = useState('')
  const [lastSavedBill, setLastSavedBill] = useState(null)
  const [activeReceipt, setActiveReceipt] = useState(null)

  useEffect(() => {
    if (cart.length === 0) {
      setTax(Number(prefs?.defaultGst || 0))
    }
  }, [prefs?.defaultGst])

  const loadBillingData = async () => {
    const [prods, held, nextNo] = await Promise.all([
      getProductsByShop(shop.id),
      getHeldBillsByShop(shop.id),
      getNextBillNumber(shop.id),
    ])
    setProducts(prods)
    setHeldBills(held)
    setNextNumber(nextNo)
  }

  useEffect(() => {
    loadBillingData()
  }, [shop.id])

  const categories = useMemo(() => {
    const cats = new Set(products.map((p) => p.category || 'General'))
    return ['All', ...Array.from(cats)]
  }, [products])

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase()
    return products.filter((p) => {
      const catMatch = selectedCategory === 'All' || (p.category || 'General') === selectedCategory
      if (!catMatch) return false
      if (!q) return true
      return (
        p.name.toLowerCase().includes(q) ||
        (p.sku && p.sku.toLowerCase().includes(q)) ||
        (p.category && p.category.toLowerCase().includes(q))
      )
    })
  }, [products, search, selectedCategory])

  const addProductToCart = (product) => {
    if (prefs?.posBeep) playPosBeep()
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.productId === product.id)
      if (idx >= 0) {
        const next = [...prev]
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 }
        return next
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          unit: product.unit || 'piece',
          price: Number(product.defaultPrice || 0),
          quantity: 1,
        },
      ]
    })
  }

  const handleBarcodeSearchEnter = (e) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    const q = search.trim().toLowerCase()
    if (!q) return
    const exactSku = products.find((p) => p.sku && p.sku.toLowerCase() === q)
    const target = exactSku || (filteredProducts.length === 1 ? filteredProducts[0] : null)
    if (target) {
      addProductToCart(target)
      setSearch('')
    }
  }

  const handleAddCustomItem = (e) => {
    e.preventDefault()
    if (!customItem.name.trim()) return
    if (prefs?.posBeep) playPosBeep()
    setCart((prev) => [
      ...prev,
      {
        productId: null,
        name: customItem.name.trim(),
        unit: 'piece',
        price: Number(customItem.price || 0),
        quantity: Number(customItem.quantity || 1),
      },
    ])
    setCustomItem({ name: '', price: '', quantity: 1 })
  }

  const updateCartItem = (index, field, value) => {
    setCart((prev) =>
      prev.map((item, idx) =>
        idx === index
          ? {
              ...item,
              [field]: field === 'name' ? value : Math.max(0, Number(value || 0)),
            }
          : item
      )
    )
  }

  const removeCartItem = (index) => {
    setCart((prev) => prev.filter((_, idx) => idx !== index))
  }

  const totals = useMemo(() => {
    const subtotal = cart.reduce(
      (sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 0),
      0
    )
    const discRaw = Number(discount || 0)
    const discountAmount =
      discountType === 'percent'
        ? Math.min(subtotal, (subtotal * discRaw) / 100)
        : Math.min(subtotal, discRaw)
    const taxable = Math.max(0, subtotal - discountAmount)
    const taxAmount = (taxable * Number(tax || 0)) / 100
    const total = taxable + taxAmount
    const paid =
      advancePaid !== '' && advancePaid !== null
        ? Math.min(total, Math.max(0, Number(advancePaid)))
        : paymentMethod === 'credit'
        ? 0
        : total
    const balanceDue = Math.max(0, total - paid)
    return { subtotal, discountAmount, taxAmount, total, paid, balanceDue }
  }, [cart, discount, discountType, tax, advancePaid, paymentMethod])

  const resetCart = () => {
    setCart([])
    setCustomerName('')
    setCustomerPhone('')
    setDiscount(0)
    setTax(Number(prefs?.defaultGst || 0))
    setAdvancePaid('')
    setPaymentMethod('cash')
  }

  const handleHoldBill = async () => {
    if (cart.length === 0) return
    await saveHeldBill(shop.id, {
      customerName,
      customerPhone,
      items: cart,
      discount,
      discountType,
      tax,
      advancePaid,
      paymentMethod,
    })
    resetCart()
    setStatusMsg('Bill parked on hold')
    setTimeout(() => setStatusMsg(''), 2500)
    loadBillingData()
  }

  const handleResumeHeld = async (held) => {
    setCart(held.items || [])
    setCustomerName(held.customerName || '')
    setCustomerPhone(held.customerPhone || '')
    setDiscount(held.discount || 0)
    setDiscountType(held.discountType || 'flat')
    setTax(held.tax || 0)
    setAdvancePaid(held.advancePaid ?? '')
    setPaymentMethod(held.paymentMethod || 'cash')
    await deleteHeldBill(held.id)
    loadBillingData()
  }

  const handleCompleteBill = async () => {
    if (cart.length === 0) return
    setSaving(true)
    try {
      const created = await createBillRecord(
        shop.id,
        {
          customerName,
          customerPhone,
          items: cart,
          discount,
          discountType,
          tax,
          advancePaid,
          paymentMethod,
          createdBy: user.username,
        },
        shop.billPrefix || 'QS'
      )
      resetCart()
      await loadBillingData()
      setLastSavedBill(created)
      if (prefs?.autoOpenReceipt !== false) {
        setActiveReceipt(created)
      } else {
        setStatusMsg(`Saved #${created.billCode || created.billNumber}`)
        setTimeout(() => setStatusMsg(''), 4000)
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div>
            <h1 className="text-lg font-extrabold text-slate-900">Quick Billing Desk</h1>
            <p className="text-xs text-slate-500">
              Today ({getTodayDate()}) • Next Bill:{' '}
              <span className="font-mono font-bold text-blue-700">#{nextNumber}</span>
            </p>
          </div>

          {heldBills.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {heldBills.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => handleResumeHeld(h)}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1.5 text-xs font-bold text-amber-800 transition hover:bg-amber-200"
                >
                  <PlayCircle className="h-3.5 w-3.5" />
                  Resume: {h.label} ({h.items?.length || 0})
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={handleBarcodeSearchEnter}
              placeholder="Search product name or scan SKU/barcode & press Enter..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-blue-600 focus:bg-white"
            />
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                  selectedCategory === cat
                    ? 'bg-blue-700 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="mt-4 grid max-h-[380px] gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2 xl:grid-cols-3">
            {filteredProducts.map((p) => {
              const lowStock =
                p.stock !== null && p.stock !== undefined && p.stock <= (p.lowStockThreshold ?? 5)
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => addProductToCart(p)}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-left transition hover:border-blue-500 hover:bg-blue-50/40 active:scale-[0.98]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="line-clamp-2 text-sm font-bold text-slate-900">{p.name}</span>
                      {p.sku && (
                        <span className="shrink-0 rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                          {p.sku}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {p.category || 'General'} • per {p.unit}
                    </p>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between tabular-nums">
                    <span className="text-sm font-extrabold text-blue-700">
                      {p.defaultPrice > 0 ? formatINR(p.defaultPrice) : 'Manual ₹'}
                    </span>
                    {p.stock !== null && p.stock !== undefined && (
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                          lowStock ? 'bg-rose-100 text-rose-700' : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        Stock: {p.stock}
                      </span>
                    )}
                  </div>
                </button>
              )
            })}
            {filteredProducts.length === 0 && (
              <div className="col-span-full py-8 text-center text-sm text-slate-500">
                No matching products. Use Quick Custom Item below or add products in Catalogue.
              </div>
            )}
          </div>
        </div>

        <form
          onSubmit={handleAddCustomItem}
          className="flex flex-wrap items-end gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
        >
          <div className="min-w-[160px] flex-1">
            <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
              Quick Custom Item
            </label>
            <input
              type="text"
              value={customItem.name}
              onChange={(e) => setCustomItem({ ...customItem, name: e.target.value })}
              placeholder="Any item name..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
            />
          </div>
          <div className="w-24">
            <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Rate ₹</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={customItem.price}
              onChange={(e) => setCustomItem({ ...customItem, price: e.target.value })}
              placeholder="0"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
            />
          </div>
          <div className="w-20">
            <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Qty</label>
            <input
              type="number"
              min="0.1"
              step="0.1"
              value={customItem.quantity}
              onChange={(e) => setCustomItem({ ...customItem, quantity: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white transition hover:bg-blue-800"
          >
            <Plus className="h-4 w-4" />
            Add
          </button>
        </form>
      </div>

      {/* RIGHT: Active Bill Cart */}
      <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-5">
        <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="text-base font-extrabold text-slate-900">
            Current Bill ({cart.length} items)
          </h2>
          <div className="flex items-center gap-2">
            {statusMsg && (
              <span className="rounded-lg bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-700">
                {statusMsg}
              </span>
            )}
            {lastSavedBill && prefs?.autoOpenReceipt === false && (
              <button
                type="button"
                onClick={() => setActiveReceipt(lastSavedBill)}
                className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700 hover:bg-blue-100"
              >
                Last Receipt
              </button>
            )}
            <button
              type="button"
              onClick={handleHoldBill}
              disabled={cart.length === 0}
              className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800 transition hover:bg-amber-100 disabled:opacity-40"
            >
              <PauseCircle className="h-3.5 w-3.5" />
              Hold Bill
            </button>
          </div>
        </div>

        <div className="mb-3 grid grid-cols-2 gap-2">
          <div className="relative">
            <UserPlus className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Customer Name"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-2.5 text-xs outline-none focus:border-blue-600 focus:bg-white"
            />
          </div>
          <input
            type="tel"
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
            placeholder="WhatsApp / Mobile"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs outline-none focus:border-blue-600 focus:bg-white"
          />
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto pr-1" style={{ maxHeight: '280px' }}>
          {cart.map((item, idx) => (
            <div
              key={idx}
              className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 tabular-nums"
            >
              <div className="min-w-0 flex-1">
                <input
                  type="text"
                  value={item.name}
                  onChange={(e) => updateCartItem(idx, 'name', e.target.value)}
                  className="w-full truncate bg-transparent text-xs font-bold text-slate-900 outline-none"
                />
                <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-500">
                  <span>Rate ₹:</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.price}
                    onChange={(e) => updateCartItem(idx, 'price', e.target.value)}
                    className="w-16 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-xs font-semibold text-slate-900"
                  />
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    item.quantity <= 1
                      ? removeCartItem(idx)
                      : updateCartItem(idx, 'quantity', item.quantity - 1)
                  }
                  className="h-6 w-6 rounded bg-slate-200 text-xs font-bold hover:bg-slate-300"
                >
                  -
                </button>
                <input
                  type="number"
                  min="0.1"
                  step="0.1"
                  value={item.quantity}
                  onChange={(e) => updateCartItem(idx, 'quantity', e.target.value)}
                  className="w-11 rounded border border-slate-300 bg-white py-0.5 text-center text-xs font-bold"
                />
                <button
                  type="button"
                  onClick={() => updateCartItem(idx, 'quantity', item.quantity + 1)}
                  className="h-6 w-6 rounded bg-slate-200 text-xs font-bold hover:bg-slate-300"
                >
                  +
                </button>
              </div>

              <div className="w-16 text-right text-xs font-extrabold text-slate-900">
                {formatINR(Number(item.price) * Number(item.quantity))}
              </div>
              <button
                type="button"
                onClick={() => removeCartItem(idx)}
                className="text-slate-400 hover:text-rose-600"
                aria-label="Remove item"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
          {cart.length === 0 && (
            <div className="flex h-36 items-center justify-center rounded-xl border border-dashed border-slate-300 text-xs text-slate-400">
              Tap products on the left to add to bill
            </div>
          )}
        </div>

        <div className="mt-4 space-y-3 border-t border-slate-200 pt-3">
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">
                Discount
              </label>
              <div className="flex rounded-lg border border-slate-300">
                <input
                  type="number"
                  min="0"
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                  className="w-full rounded-l-lg px-2 py-1 text-xs outline-none"
                />
                <button
                  type="button"
                  onClick={() => setDiscountType((t) => (t === 'flat' ? 'percent' : 'flat'))}
                  className="rounded-r-lg bg-slate-100 px-2 text-xs font-bold text-slate-700"
                >
                  {discountType === 'flat' ? '₹' : '%'}
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">
                GST %
              </label>
              <select
                value={tax}
                onChange={(e) => setTax(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs outline-none"
              >
                {[0, 5, 12, 18, 28].map((r) => (
                  <option key={r} value={r}>
                    {r}%
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">
                Advance Paid
              </label>
              <input
                type="number"
                min="0"
                value={advancePaid}
                onChange={(e) => setAdvancePaid(e.target.value)}
                placeholder="Full"
                className="w-full rounded-lg border border-slate-300 px-2 py-1 text-xs outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {[
              { id: 'cash', label: 'Cash', icon: Banknote },
              { id: 'upi', label: 'UPI', icon: QrCode },
              { id: 'card', label: 'Card', icon: CreditCard },
              { id: 'credit', label: 'Udhaar', icon: Wallet },
            ].map((m) => {
              const Icon = m.icon
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPaymentMethod(m.id)}
                  className={`flex items-center justify-center gap-1 rounded-xl border py-2 text-xs font-bold transition ${
                    paymentMethod === m.id
                      ? 'border-blue-700 bg-blue-700 text-white shadow-xs'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {m.label}
                </button>
              )
            })}
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-slate-900 tabular-nums">
            <div className="flex justify-between text-xs text-slate-600">
              <span>Subtotal</span>
              <span>{formatINR(totals.subtotal)}</span>
            </div>
            {totals.discountAmount > 0 && (
              <div className="flex justify-between text-xs font-semibold text-amber-700">
                <span>Discount</span>
                <span>-{formatINR(totals.discountAmount)}</span>
              </div>
            )}
            {totals.taxAmount > 0 && (
              <div className="flex justify-between text-xs text-slate-600">
                <span>GST ({tax}%)</span>
                <span>{formatINR(totals.taxAmount)}</span>
              </div>
            )}
            <div className="mt-1.5 flex items-center justify-between border-t border-slate-200 pt-2">
              <span className="text-sm font-bold text-slate-900">Total Payable</span>
              <span className="text-2xl font-extrabold text-blue-700">
                {formatINR(totals.total)}
              </span>
            </div>
            {totals.balanceDue > 0 && (
              <div className="mt-1 flex justify-between text-xs font-bold text-amber-700">
                <span>Balance Due (Udhaar)</span>
                <span>{formatINR(totals.balanceDue)}</span>
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={cart.length === 0 || saving}
            onClick={handleCompleteBill}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-800 disabled:opacity-40"
          >
            <Printer className="h-4 w-4" />
            {saving ? 'Saving Bill...' : 'Save Bill & Open Receipt'}
          </button>
        </div>
      </div>

      {activeReceipt && (
        <ReceiptPreviewModal
          bill={activeReceipt}
          shop={shop}
          prefs={prefs}
          onClose={() => setActiveReceipt(null)}
        />
      )}
    </div>
  )
}
