import { useEffect, useMemo, useState } from 'react'
import { CheckCircle2, Printer, Search, XCircle } from 'lucide-react'
import { getBillsByShop, settleBillBalance, voidBillRecord } from '../api/desktopApi'
import { formatINR } from '../utils/format'
import ReceiptPreviewModal from '../components/ReceiptPreviewModal'

export default function HistoryPage({ shop, prefs }) {
  const [bills, setBills] = useState([])
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [selectedBill, setSelectedBill] = useState(null)

  const load = async () => {
    const list = await getBillsByShop(shop.id)
    setBills(list)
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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900">Bills History &amp; Udhaar Dues</h1>
          <p className="text-xs text-slate-500 tabular-nums">
            {bills.length} total bills • Pending Udhaar / Balance:{' '}
            <span className="font-bold text-amber-700">{formatINR(totalPendingDue)}</span>
          </p>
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
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                filter === f.id
                  ? 'bg-blue-700 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="relative mb-3 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Bill #, Customer Name or Phone..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-600 focus:bg-white"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm tabular-nums">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-2.5 pr-3">Bill #</th>
                <th className="py-2.5 pr-3">Date &amp; Time</th>
                <th className="py-2.5 pr-3">Customer</th>
                <th className="py-2.5 pr-3">Method</th>
                <th className="py-2.5 pr-3 text-right">Total</th>
                <th className="py-2.5 pr-3 text-right">Balance Due</th>
                <th className="py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((b) => {
                const isVoid = b.status === 'void'
                return (
                  <tr key={b.id} className={isVoid ? 'bg-rose-50/40 opacity-60' : 'hover:bg-slate-50'}>
                    <td className="py-2.5 pr-3 font-mono text-xs font-bold text-slate-900">
                      #{b.billCode || b.billNumber}
                      {isVoid && (
                        <span className="ml-1.5 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] text-rose-700">
                          VOID
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 text-xs text-slate-600">
                      {b.billDate} • {b.billTime}
                    </td>
                    <td className="py-2.5 pr-3 text-xs">
                      <div className="font-semibold text-slate-900">
                        {b.customerName || 'Walk-in'}
                      </div>
                      {b.customerPhone && (
                        <div className="text-[11px] text-slate-500">{b.customerPhone}</div>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 text-xs font-bold uppercase text-slate-700">
                      {b.paymentMethod}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-extrabold text-slate-900">
                      {formatINR(b.total)}
                    </td>
                    <td className="py-2.5 pr-3 text-right">
                      {b.balanceDue > 0 && !isVoid ? (
                        <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
                          {formatINR(b.balanceDue)}
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-emerald-700">Paid</span>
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
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-800 hover:bg-slate-200"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          Receipt
                        </button>
                        {!isVoid && (
                          <button
                            type="button"
                            onClick={async () => {
                              await voidBillRecord(b.id)
                              load()
                            }}
                            className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            title="Void Bill"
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
                  <td colSpan={7} className="py-8 text-center text-xs text-slate-500">
                    No bills match the current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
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
