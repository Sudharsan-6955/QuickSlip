import { useEffect, useState } from 'react'
import { Download, TrendingUp } from 'lucide-react'
import { getBillsByShop, getSalesReport } from '../api/desktopApi'
import { exportRowsToCsv, formatINR, getTodayDate } from '../utils/format'

const EMPTY_REPORT = {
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

export default function ReportsPage({ shop }) {
  const [report, setReport] = useState(EMPTY_REPORT)
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState(getTodayDate())

  useEffect(() => {
    getSalesReport(shop.id, startDate, endDate).then(setReport).catch(() => {})
  }, [shop.id, startDate, endDate])

  const maxDaily = Math.max(...(report.dailySeries || []).map((d) => d.amount), 1)

  const handleExportCsv = async () => {
    const bills = await getBillsByShop(shop.id)
    const filtered = bills.filter((b) => {
      if (b.status === 'void') return false
      if (startDate && b.billDate < startDate) return false
      if (endDate && b.billDate > endDate) return false
      return true
    })

    exportRowsToCsv(
      `QuickSlip-Sales-${startDate || 'all'}-to-${endDate || 'today'}.csv`,
      ['Bill Code', 'Date', 'Time', 'Customer', 'Phone', 'Method', 'Subtotal', 'Discount', 'GST', 'Total', 'Paid', 'Balance Due'],
      filtered.map((b) => [
        b.billCode || b.billNumber,
        b.billDate,
        b.billTime,
        b.customerName || 'Walk-in',
        b.customerPhone || '',
        b.paymentMethod.toUpperCase(),
        b.subtotal,
        b.discount,
        b.taxAmount,
        b.total,
        b.advancePaid,
        b.balanceDue,
      ])
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900">Sales Reports &amp; Analytics</h1>
          <p className="text-xs text-slate-500">
            Compiled SQLite SQL aggregation • Instant performance even at 50,000+ bills
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs outline-none"
          />
          <span className="text-xs text-slate-400">to</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs outline-none"
          />
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white transition hover:bg-blue-800"
          >
            <Download className="h-4 w-4" />
            Export Excel CSV
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 tabular-nums">
        {[
          { label: 'Total Sales', value: formatINR(report.totalSales), sub: `${report.totalBills} bills` },
          { label: 'Average Bill', value: formatINR(report.avgBill), sub: 'Per completed invoice' },
          { label: 'GST Collected', value: formatINR(report.totalTax), sub: `Discounts: ${formatINR(report.totalDiscount)}` },
          { label: 'Pending Udhaar', value: formatINR(report.totalDue), sub: 'Receivable balance' },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">{kpi.label}</p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">{kpi.value}</p>
            <p className="mt-0.5 text-xs text-slate-500">{kpi.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-12 tabular-nums">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
              <TrendingUp className="h-4 w-4 text-blue-700" />
              Daily Sales Trend (Last 10 Active Days)
            </h2>
          </div>

          {report.dailySeries.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              No sales data in the selected date range.
            </div>
          ) : (
            <div className="flex h-48 items-end gap-3 pt-4">
              {report.dailySeries.map((row) => {
                const heightPct = Math.max(8, Math.round((row.amount / maxDaily) * 100))
                return (
                  <div key={row.date} className="flex flex-1 flex-col items-center gap-1.5">
                    <span className="text-[10px] font-bold text-slate-600">
                      {formatINR(row.amount)}
                    </span>
                    <div className="flex h-32 w-full items-end">
                      <div
                        style={{ height: `${heightPct}%` }}
                        className="w-full rounded-t-lg bg-blue-600 transition-all hover:bg-blue-700"
                      />
                    </div>
                    <span className="text-[10px] font-medium text-slate-500">
                      {row.date.slice(5)}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="mb-3 text-sm font-extrabold text-slate-900">Payment Breakdown</h2>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {[
                { label: 'CASH', amt: report.cashTotal },
                { label: 'UPI', amt: report.upiTotal },
                { label: 'CARD', amt: report.cardTotal },
                { label: 'CREDIT', amt: report.creditTotal },
              ].map((m) => (
                <div key={m.label} className="rounded-xl bg-slate-50 p-3">
                  <div className="font-bold uppercase text-slate-500">{m.label}</div>
                  <div className="mt-0.5 text-base font-extrabold text-slate-900">
                    {formatINR(m.amt)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="mb-3 text-sm font-extrabold text-slate-900">Top Selling Items</h2>
            <div className="space-y-2">
              {report.topProducts.map((p) => (
                <div key={p.name} className="flex items-center justify-between text-xs">
                  <span className="truncate font-semibold text-slate-800">
                    {p.name} <span className="text-slate-400">({p.qty})</span>
                  </span>
                  <span className="font-bold text-blue-700">{formatINR(p.revenue)}</span>
                </div>
              ))}
              {report.topProducts.length === 0 && (
                <p className="text-xs text-slate-400">No items sold yet.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
