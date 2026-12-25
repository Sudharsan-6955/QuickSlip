import { useEffect, useMemo, useState } from 'react'
import {
  CheckCircle2,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  Search,
  XCircle,
} from 'lucide-react'
import { getBillsByShop, settleBillBalance, voidBillRecord } from '../api/desktopApi'
import { formatINR } from '../utils/format'
import ReceiptPreviewModal from '../components/ReceiptPreviewModal'

export default function HistoryPage({ shop, prefs, onNavigate }) {
  const [bills, setBills] = useState([])
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [selectedBill, setSelectedBill] = useState(null)
  const [refreshing, setRefreshing] = useState(false)

  const load = async () => {
    setRefreshing(true)
    try {
      const list = await getBillsByShop(shop.id)
      setBills(list)
    } finally {
      setRefreshing(false)
    }
  }

  useEffect(() => {
    load()
  }, [shop.id])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return bills.filter((b) => {
      if (filter === 'due' && !(b.balanceDue > 0 && b.status !== 'void')) return false
      if (['cash', 'upi', 'card'].includes(filter) && b.paymentMethod !== filter) return false
      if (!q) return true
      return (
        String(b.billCode || b.billNumber).toLowerCase().includes(q) ||
        (b.customerName || '').toLowerCase().includes(q) ||
        (b.customerPhone || '').toLowerCase().includes(q)
      )
    })
  }, [bills, search, filter])

  const totalPendingDue = useMemo(
    () =>
      bills
        .filter((b) => b.status !== 'void')
        .reduce((sum, b) => sum + Number(b.balanceDue || 0), 0),
    [bills]
  )

  const handleVoid = async (bill) => {
    const ok = window.confirm(
      `Void Bill #${bill.billCode || bill.billNumber}? Product stock quantities from this bill will be restored automatically.`
    )
    if (!ok) return
    await voidBillRecord(bill.id)
    load()
  }

  return (
    <div className="space-y-5">
      {/* Reference-style Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#141413] text-[#EA580C] shadow-xs">
            <Receipt className="h-5 w-5" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold tracking-tight text-[#141413]">
                Billing History
              </h1>
              <span className="rounded-full bg-[#FBF5EA] px-2.5 py-0.5 text-xs font-bold text-[#9A6B2F]">
                {bills.length} bills
              </span>
              {totalPendingDue > 0 && (
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                  Udhaar Due: {formatINR(totalPendingDue)}
                </span>
              )}
            </div>
            <p className="text-xs text-stone-500">
              Keep track of every bill created in your shop &amp; settle Udhaar dues anytime.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5D7C6] bg-white px-3.5 py-2 text-xs font-bold text-[#141413] transition hover:bg-[#FBF5EA]"
        >
          <RefreshCw className={`h-3.5 w-3.5 text-[#EA580C] ${refreshing ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Filters & Search Card */}
      <div className="qs-stagger-1 rounded-2xl border border-[#E9DFD3] bg-white p-5 shadow-xs">
        {bills.length === 0 ? (
          <div className="py-12 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FBF5EA] text-[#9A6B2F]">
              <Receipt className="h-6 w-6" />
            </div>
            <h3 className="text-base font-extrabold text-[#141413]">No bills yet</h3>
            <p className="mt-1 text-xs text-stone-500">
              Create your first bill and it will appear here.
            </p>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('billing')}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#EA580C] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#C2410C]"
              >
                <Plus className="h-4 w-4" />
                Create New Bill
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="relative w-full max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by Bill #, Customer Name or Phone..."
                  className="w-full rounded-xl border border-[#E5D7C6] bg-[#FAF7F2] py-2 pl-9 pr-3 text-sm outline-none focus:border-[#EA580C] focus:bg-white"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all', label: 'All Bills' },
                  { id: 'due', label: 'Balance Due' },
                  { id: 'cash', label: 'Cash' },
                  { id: 'upi', label: 'UPI' },
                  { id: 'card', label: 'Card' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFilter(f.id)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                      filter === f.id
                        ? 'bg-[#141413] text-white'
                        : 'bg-[#FAF7F2] text-stone-600 hover:bg-[#FBF5EA] hover:text-[#141413]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm tabular-nums">
                <thead>
                  <tr className="border-b border-[#E9DFD3] text-[11px] font-bold uppercase text-stone-500">
                    <th className="py-2.5 pr-3">Bill #</th>
                    <th className="py-2.5 pr-3">Date &amp; Time</th>
                    <th className="py-2.5 pr-3">Customer</th>
                    <th className="py-2.5 pr-3">Method</th>
                    <th className="py-2.5 pr-3 text-right">Total</th>
                    <th className="py-2.5 pr-3 text-right">Balance Due</th>
                    <th className="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1E8DC]">
                  {filtered.map((b) => {
                    const isVoid = b.status === 'void'
                    return (
                      <tr
                        key={b.id}
                        className={isVoid ? 'bg-rose-50/40 opacity-65' : 'hover:bg-[#FAF7F2]'}
                      >
                        <td className="py-2.5 pr-3 font-mono text-xs font-extrabold text-[#141413]">
                          #{b.billCode || b.billNumber}
                          {isVoid && (
                            <span className="ml-1.5 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] text-rose-700">
                              VOID
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 text-xs text-stone-600">
                          {b.billDate} • {b.billTime}
                        </td>
                        <td className="py-2.5 pr-3 text-xs">
                          <div className="font-bold text-[#141413]">
                            {b.customerName || 'Walk-in'}
                          </div>
                          {b.customerPhone && (
                            <div className="text-[11px] text-stone-500">{b.customerPhone}</div>
                          )}
                        </td>
                        <td className="py-2.5 pr-3">
                          <span className="rounded-md bg-[#FBF5EA] px-2 py-0.5 text-[11px] font-bold uppercase text-[#9A6B2F]">
                            {b.paymentMethod}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3 text-right font-extrabold text-[#141413]">
                          {formatINR(b.total)}
                        </td>
                        <td className="py-2.5 pr-3 text-right">
                          {b.balanceDue > 0 && !isVoid ? (
                            <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
                              {formatINR(b.balanceDue)}
                            </span>
                          ) : (
                            <span className="text-xs font-bold text-emerald-700">Paid</span>
                          )}
                        </td>
                        <td className="py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {b.balanceDue > 0 && !isVoid && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await settleBillBalance(b.id)
                                  load()
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                                title="Mark balance paid"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Settle
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setSelectedBill(b)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E5D7C6] bg-[#FAF7F2] px-2.5 py-1 text-xs font-bold text-[#141413] hover:bg-[#FBF5EA]"
                            >
                              <Printer className="h-3.5 w-3.5 text-[#EA580C]" />
                              Receipt
                            </button>
                            {!isVoid && (
                              <button
                                type="button"
                                onClick={() => handleVoid(b)}
                                className="rounded-lg p-1 text-stone-400 hover:bg-rose-50 hover:text-rose-600"
                                title="Void Bill & Restore Stock"
                              >
                                <XCircle className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-xs text-stone-500">
                        No bills match the current search or filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {selectedBill && (
        <ReceiptPreviewModal
          bill={selectedBill}
          shop={shop}
          prefs={prefs}
          onClose={() => setSelectedBill(null)}
        />
      )}
    </div>
  )
}
