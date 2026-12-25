import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  CreditCard,
  PauseCircle,
  PlayCircle,
  Plus,
  Printer,
  QrCode,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  Wallet,
} from 'lucide-react'
import {
  createBillRecord,
  deleteHeldBill,
  getBillsByShop,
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
  const [customerLookup, setCustomerLookup] = useState({})
  const [nextNumber, setNextNumber] = useState(1)
  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('All')

  const [cart, setCart] = useState([])
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [matchedCustomer, setMatchedCustomer] = useState(false)
  const [discount, setDiscount] = useState(0)
  const [discountType, setDiscountType] = useState('flat')
  const [tax, setTax] = useState(Number(prefs?.defaultGst || 0))
  const [paymentMethod, setPaymentMethod] = useState('cash')
  const [advancePaid, setAdvancePaid] = useState('')
  const [cashTendered, setCashTendered] = useState('')

  const [customItem, setCustomItem] = useState({ name: '', price: '', quantity: 1 })
  const [saving, setSaving] = useState(false)
  const [statusMsg, setStatusMsg] = useState('')
  const [lastSavedBill, setLastSavedBill] = useState(null)
  const [activeReceipt, setActiveReceipt] = useState(null)

  const searchInputRef = useRef(null)

  useEffect(() => {
    if (cart.length === 0) {
      setTax(Number(prefs?.defaultGst || 0))
    }
  }, [prefs?.defaultGst, cart.length])

  const loadBillingData = async () => {
    const [prods, held, nextNo, recentBills] = await Promise.all([
      getProductsByShop(shop.id),
      getHeldBillsByShop(shop.id),
      getNextBillNumber(shop.id),
      getBillsByShop(shop.id).catch(() => []),
    ])
    setProducts(prods)
    setHeldBills(held)
    setNextNumber(nextNo)

    // Returning customer phone lookup map
    const map = {}
    for (const b of recentBills || []) {
      const cleanPhone = String(b.customerPhone || '').replace(/\D/g, '')
      if (cleanPhone.length >= 10 && b.customerName && !map[cleanPhone]) {
        map[cleanPhone] = b.customerName
      }
    }
    setCustomerLookup(map)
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

  const changeReturn = useMemo(() => {
    if (paymentMethod !== 'cash' || cashTendered === '') return null
    const tendered = Number(cashTendered || 0)
    return tendered - totals.paid
  }, [paymentMethod, cashTendered, totals.paid])

  const resetCart = () => {
    setCart([])
    setCustomerName('')
    setCustomerPhone('')
    setMatchedCustomer(false)
    setDiscount(0)
    setTax(Number(prefs?.defaultGst || 0))
    setAdvancePaid('')
    setCashTendered('')
    setPaymentMethod('cash')
  }

  const handlePhoneChange = (val) => {
    setCustomerPhone(val)
    const digits = val.replace(/\D/g, '')
    const found = customerLookup[digits]
    if (found) {
      if (!customerName.trim()) {
        setCustomerName(found)
      }
      setMatchedCustomer(true)
    } else {
      setMatchedCustomer(false)
    }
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
    if (cart.length === 0 || saving) return

    const hasZeroPrice = cart.some((item) => Number(item.price || 0) <= 0)
    if (hasZeroPrice) {
      const proceed = window.confirm(
        'One or more cart items have ₹0 rate. Are you sure you want to complete this bill?'
      )
      if (!proceed) return
    }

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

  // POS Keyboard Shortcuts (F2 Search, F8 Hold, F9 Save & Print, Esc Close Receipt)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'F2') {
        e.preventDefault()
        searchInputRef.current?.focus()
      } else if (e.key === 'F8' && cart.length > 0) {
        e.preventDefault()
        handleHoldBill()
      } else if (e.key === 'F9' && cart.length > 0 && !activeReceipt) {
        e.preventDefault()
        handleCompleteBill()
      } else if (e.key === 'Escape' && activeReceipt) {
        setActiveReceipt(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      {/* Left Side: Catalogue Search & Quick Items */}
      <div className="space-y-4 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E9DFD3] bg-white p-4 shadow-xs">
          <div>
            <h1 className="text-lg font-extrabold text-[#141413]">Quick Billing Desk</h1>
            <p className="text-xs text-stone-500">
              Today ({getTodayDate()}) • Next Bill:{' '}
              <span className="font-mono font-bold text-[#EA580C]">#{nextNumber}</span>
              <span className="ml-2 hidden text-[11px] text-stone-400 sm:inline">
                (F2 Search • F8 Hold • F9 Save)
              </span>
            </p>
          </div>

          {heldBills.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {heldBills.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => handleResumeHeld(h)}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-[#9A6B2F] transition hover:bg-amber-100"
                >
                  <PlayCircle className="h-3.5 w-3.5 text-[#EA580C]" />
                  Resume: {h.label} ({h.items?.length || 0})
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#E9DFD3] bg-white p-4 shadow-xs">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-stone-400" />
            <input
              ref={searchInputRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={handleBarcodeSearchEnter}
              placeholder="Search product name or scan SKU/barcode & press Enter... (F2)"
              className="w-full rounded-xl border border-[#E5D7C6] bg-[#FAF7F2] py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-[#EA580C] focus:bg-white"
            />
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                  selectedCategory === cat
                    ? 'bg-[#141413] text-white'
                    : 'bg-[#FAF7F2] text-stone-600 hover:bg-[#FBF5EA] hover:text-[#141413]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="mt-4 grid max-h-[340px] gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2 xl:grid-cols-3">
            {filteredProducts.map((p) => {
              const hasStock = p.stock !== null && p.stock !== undefined
              const outOfStock = hasStock && p.stock <= 0
              const lowStock = hasStock && !outOfStock && p.stock <= (p.lowStockThreshold ?? 5)
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => addProductToCart(p)}
                  className={`flex flex-col justify-between rounded-xl border p-3 text-left transition active:scale-[0.98] ${
                    outOfStock
                      ? 'border-rose-200 bg-rose-50/40 hover:border-rose-400'
                      : 'border-[#E9DFD3] bg-[#FAF7F2] hover:border-[#EA580C] hover:bg-orange-50/50'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="line-clamp-2 text-sm font-bold text-[#141413]">
                        {p.name}
                      </span>
                      {p.sku && (
                        <span className="shrink-0 rounded bg-[#F5EFE6] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#9A6B2F]">
                          {p.sku}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-stone-500">
                      {p.category || 'General'} • per {p.unit}
                    </p>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between tabular-nums">
                    <span className="text-sm font-extrabold text-[#EA580C]">
                      {p.defaultPrice > 0 ? formatINR(p.defaultPrice) : 'Manual ₹'}
                    </span>
                    {hasStock && (
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          outOfStock
                            ? 'bg-rose-100 text-rose-700'
                            : lowStock
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-white text-stone-600'
                        }`}
                      >
                        {outOfStock ? 'Out of stock' : `Qty: ${p.stock}`}
                      </span>
                    )}
                  </div>
                </button>
              )
            })}
            {filteredProducts.length === 0 && (
              <div className="col-span-full rounded-xl border border-dashed border-[#E5D7C6] py-10 text-center text-xs text-stone-500">
                No matching products. Add items from the Products tab or enter a custom item below.
              </div>
            )}
          </div>
        </div>

        {/* Manual / Custom Item Quick Bar */}
        <form
          onSubmit={handleAddCustomItem}
          className="flex flex-wrap items-end gap-2 rounded-2xl border border-[#E9DFD3] bg-white p-3.5 shadow-xs"
        >
          <div className="min-w-[160px] flex-1">
            <label className="mb-1 block text-[11px] font-bold text-stone-600">
              Instant / Unlisted Item
            </label>
            <input
              type="text"
              value={customItem.name}
              onChange={(e) => setCustomItem({ ...customItem, name: e.target.value })}
              placeholder="Custom product / service"
              className="w-full rounded-xl border border-[#E5D7C6] bg-[#FAF7F2] px-3 py-2 text-xs outline-none focus:border-[#EA580C] focus:bg-white"
            />
          </div>
          <div className="w-24">
            <label className="mb-1 block text-[11px] font-bold text-stone-600">Rate ₹</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={customItem.price}
              onChange={(e) => setCustomItem({ ...customItem, price: e.target.value })}
              placeholder="0"
              className="w-full rounded-xl border border-[#E5D7C6] bg-[#FAF7F2] px-2.5 py-2 text-xs outline-none focus:border-[#EA580C] focus:bg-white"
            />
          </div>
          <div className="w-20">
            <label className="mb-1 block text-[11px] font-bold text-stone-600">Qty</label>
            <input
              type="number"
              min="1"
              step="1"
              value={customItem.quantity}
              onChange={(e) => setCustomItem({ ...customItem, quantity: e.target.value })}
              className="w-full rounded-xl border border-[#E5D7C6] bg-[#FAF7F2] px-2.5 py-2 text-xs outline-none focus:border-[#EA580C] focus:bg-white"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-xl bg-[#141413] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#EA580C]"
          >
            <Plus className="h-3.5 w-3.5" /> Add to Bill
          </button>
        </form>
      </div>

      {/* Right Side: Customer, Cart, Checkout */}
      <div className="space-y-4 lg:col-span-5">
        {statusMsg && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              {statusMsg}
            </span>
            {lastSavedBill && (
              <button
                type="button"
                onClick={() => setActiveReceipt(lastSavedBill)}
                className="rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] text-white"
              >
                Open Receipt
              </button>
            )}
          </div>
        )}

        <div className="rounded-2xl border border-[#E9DFD3] bg-white p-4 shadow-xs">
          {/* Customer Details + Returning Customer Lookup */}
          <div className="mb-3 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#141413]">
              <UserPlus className="h-4 w-4 text-[#EA580C]" />
              Customer Info (Optional)
            </span>
            {matchedCustomer && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-[#9A6B2F]">
                <UserCheck className="h-3 w-3" /> Returning Customer
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Customer name"
              className="rounded-xl border border-[#E5D7C6] bg-[#FAF7F2] px-3 py-2 text-xs outline-none focus:border-[#EA580C] focus:bg-white"
            />
            <input
              type="tel"
              value={customerPhone}
              onChange={(e) => handlePhoneChange(e.target.value)}
              placeholder="WhatsApp / Mobile"
              className="rounded-xl border border-[#E5D7C6] bg-[#FAF7F2] px-3 py-2 text-xs outline-none focus:border-[#EA580C] focus:bg-white"
            />
          </div>

          {/* Cart Items */}
          <div className="mt-4 border-t border-[#F1E8DC] pt-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-extrabold text-[#141413]">
                Bill Items ({cart.length})
              </span>
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={resetCart}
                  className="text-[11px] font-bold text-rose-600 hover:underline"
                >
                  Clear Cart
                </button>
              )}
            </div>

            {cart.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#E5D7C6] bg-[#FAF7F2] py-7 text-center text-xs text-stone-500">
                Click any product on the left or scan barcode to start billing.
              </div>
            ) : (
              <div className="max-h-[210px] space-y-2 overflow-y-auto pr-1">
                {cart.map((item, idx) => (
                  <div
                    key={`${item.name}-${idx}`}
                    className="flex items-center gap-2 rounded-xl border border-[#E9DFD3] bg-[#FAF7F2] p-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <input
                        type="text"
                        value={item.name}
                        onChange={(e) => updateCartItem(idx, 'name', e.target.value)}
                        className="w-full truncate bg-transparent font-bold text-[#141413] outline-none"
                      />
                      <div className="text-[10px] text-stone-500">{item.unit}</div>
                    </div>

                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={item.quantity}
                      onChange={(e) => updateCartItem(idx, 'quantity', e.target.value)}
                      className="w-14 rounded-lg border border-[#E5D7C6] bg-white px-1.5 py-1 text-center font-bold tabular-nums outline-none focus:border-[#EA580C]"
                      title="Quantity"
                    />
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={item.price}
                      onChange={(e) => updateCartItem(idx, 'price', e.target.value)}
                      className={`w-18 rounded-lg border bg-white px-1.5 py-1 text-right font-bold tabular-nums outline-none focus:border-[#EA580C] ${
                        Number(item.price || 0) <= 0
                          ? 'border-amber-400 text-amber-700'
                          : 'border-[#E5D7C6]'
                      }`}
                      title="Unit Rate"
                    />
                    <span className="w-16 text-right font-extrabold text-[#141413] tabular-nums">
                      {formatINR(Number(item.price || 0) * Number(item.quantity || 0))}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeCartItem(idx)}
                      className="rounded-lg p-1 text-stone-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Discount & GST Controls */}
          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[#F1E8DC] pt-3 text-xs">
            <div>
              <label className="mb-1 block text-[10px] font-bold text-stone-500">Discount</label>
              <div className="flex rounded-lg border border-[#E5D7C6] bg-[#FAF7F2]">
                <input
                  type="number"
                  min="0"
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                  className="w-full bg-transparent px-2 py-1.5 text-xs font-bold outline-none"
                />
                <button
                  type="button"
                  onClick={() => setDiscountType((t) => (t === 'flat' ? 'percent' : 'flat'))}
                  className="border-l border-[#E5D7C6] px-2 font-bold text-[#9A6B2F]"
                >
                  {discountType === 'flat' ? '₹' : '%'}
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[10px] font-bold text-stone-500">GST %</label>
              <select
                value={tax}
                onChange={(e) => setTax(Number(e.target.value))}
                className="w-full rounded-lg border border-[#E5D7C6] bg-[#FAF7F2] px-2 py-1.5 text-xs font-bold outline-none"
              >
                {[0, 5, 12, 18, 28].map((r) => (
                  <option key={r} value={r}>
                    GST {r}%
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[10px] font-bold text-stone-500">
                Advance / Paid ₹
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={advancePaid}
                onChange={(e) => setAdvancePaid(e.target.value)}
                placeholder={paymentMethod === 'credit' ? '0' : totals.total.toFixed(0)}
                className="w-full rounded-lg border border-[#E5D7C6] bg-[#FAF7F2] px-2 py-1.5 text-xs font-bold outline-none"
              />
            </div>
          </div>

          {/* Payment Method Pills */}
          <div className="mt-3 grid grid-cols-4 gap-1.5 text-xs">
            {[
              { id: 'cash', label: 'Cash', icon: Banknote },
              { id: 'upi', label: 'UPI QR', icon: QrCode },
              { id: 'card', label: 'Card', icon: CreditCard },
              { id: 'credit', label: 'Udhaar', icon: Wallet },
            ].map((m) => {
              const Icon = m.icon
              const active = paymentMethod === m.id
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPaymentMethod(m.id)}
                  className={`flex items-center justify-center gap-1 rounded-xl border py-2 text-xs font-bold transition ${
                    active
                      ? 'border-[#EA580C] bg-[#EA580C] text-white'
                      : 'border-[#E5D7C6] bg-[#FAF7F2] text-stone-700 hover:bg-[#FBF5EA]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {m.label}
                </button>
              )
            })}
          </div>

          {/* Cash Tendered & Change Calculator */}
          {paymentMethod === 'cash' && totals.paid > 0 && (
            <div className="mt-3 rounded-xl border border-[#E9DFD3] bg-[#FBF5EA] p-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-[#9A6B2F]">Cash Given by Customer:</span>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={cashTendered}
                    onChange={(e) => setCashTendered(e.target.value)}
                    placeholder={totals.paid.toFixed(0)}
                    className="w-24 rounded-lg border border-[#E5D7C6] bg-white px-2 py-1 text-right font-mono text-xs font-bold outline-none focus:border-[#EA580C]"
                  />
                  {[100, 200, 500].map((note) => (
                    <button
                      key={note}
                      type="button"
                      onClick={() => setCashTendered(String(note))}
                      className="rounded-md border border-[#E5D7C6] bg-white px-1.5 py-1 font-mono text-[10px] font-bold text-[#141413] hover:border-[#EA580C]"
                    >
                      ₹{note}
                    </button>
                  ))}
                </div>
              </div>
              {changeReturn !== null && (
                <div className="mt-1.5 flex items-center justify-between font-bold">
                  <span className="text-stone-600">
                    {changeReturn >= 0 ? 'Balance Change to Return:' : 'Remaining Short:'}
                  </span>
                  <span
                    className={`font-mono text-sm ${
                      changeReturn >= 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {formatINR(Math.abs(changeReturn))}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Totals Box */}
          <div className="mt-3 space-y-1 rounded-xl border border-[#2C2621] bg-[#141413] p-3.5 text-xs text-white tabular-nums">
            <div className="flex justify-between text-stone-300">
              <span>Subtotal</span>
              <span>{formatINR(totals.subtotal)}</span>
            </div>
            {totals.discountAmount > 0 && (
              <div className="flex justify-between text-orange-300">
                <span>Discount</span>
                <span>-{formatINR(totals.discountAmount)}</span>
              </div>
            )}
            {totals.taxAmount > 0 && (
              <div className="flex justify-between text-stone-300">
                <span>GST ({tax}%)</span>
                <span>{formatINR(totals.taxAmount)}</span>
              </div>
            )}
            <div className="flex items-center justify-between border-t border-white/15 pt-1.5 text-base font-extrabold">
              <span>Grand Total</span>
              <span className="text-[#FB923C]">{formatINR(totals.total)}</span>
            </div>
            {totals.balanceDue > 0 && (
              <div className="flex justify-between text-[11px] font-bold text-amber-300">
                <span>Udhaar Balance Due</span>
                <span>{formatINR(totals.balanceDue)}</span>
              </div>
            )}
          </div>

          {/* Primary Actions */}
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              disabled={cart.length === 0}
              onClick={handleHoldBill}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E5D7C6] bg-[#FAF7F2] px-3.5 py-2.5 text-xs font-bold text-[#141413] transition hover:bg-amber-50 disabled:opacity-45"
              title="Park Bill (F8)"
            >
              <PauseCircle className="h-4 w-4 text-[#9A6B2F]" />
              Hold
            </button>

            <button
              type="button"
              disabled={cart.length === 0 || saving}
              onClick={handleCompleteBill}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#EA580C] py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#C2410C] disabled:opacity-45"
              title="Complete & Open Receipt (F9)"
            >
              <Printer className="h-4 w-4" />
              {saving ? 'Saving...' : 'Complete & Print Bill (F9)'}
            </button>
          </div>

          {cart.some((i) => Number(i.price || 0) <= 0) && (
            <div className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-amber-700">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              Note: At least one item currently has ₹0 rate.
            </div>
          )}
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
