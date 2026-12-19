import { useEffect, useMemo, useState } from 'react'
import { Download, TrendingUp } from 'lucide-react'
import { getBillsByShop } from '../db/quickslipDb'
import { exportRowsToCsv, formatINR, getTodayDate } from '../utils/format'

export default function ReportsPage({ shop }) {
  const [bills, setBills] = useState([])
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState(getTodayDate())

  useEffect(() => {
    getBillsByShop(shop.id).then(setBills)
  }, [shop.id])

  const filtered = useMemo(() => {
    return bills.filter((b) => {
      if (b.status === 'void') return false
      if (startDate && b.billDate < startDate) return false
      if (endDate && b.billDate > endDate) return false
      return true
    })
  }, [bills, startDate, endDate])

  const metrics = useMemo(() => {
    let totalSales = 0
    let totalDiscount = 0
    let totalTax = 0
    let totalDue = 0
    const byMethod = { cash: 0, upi: 0, card: 0, credit: 0 }
    const productMap = new Map()
    const dailyMap = new Map()

    for (const b of filtered) {
      totalSales += Number(b.total || 0)
      totalDiscount += Number(b.discount || 0)
      totalTax += Number(b.taxAmount || 0)
      totalDue += Number(b.balanceDue || 0)
      byMethod[b.paymentMethod] = (byMethod[b.paymentMethod] || 0) + Number(b.total || 0)
      dailyMap.set(b.billDate, (dailyMap.get(b.billDate) || 0) + Number(b.total || 0))

      for (const item of b.items || []) {
        const prev = productMap.get(item.name) || { name: item.name, qty: 0, revenue: 0 }
        prev.qty += Number(item.quantity || 0)
        prev.revenue += Number(item.amount || 0)
        productMap.set(item.name, prev)
      }
    }

    const topProducts = Array.from(productMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6)

    const dailySeries = Array.from(dailyMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-10)

    return {
      totalBills: filtered.length,
      totalSales,
      avgBill: filtered.length ? totalSales / filtered.length : 0,
      totalDiscount,
      totalTax,
      totalDue,
      byMethod,
      topProducts,
      dailySeries,
    }
  }, [filtered])

  const maxDaily = Math.max(...metrics.dailySeries.map((d) => d[1]), 1)

  const handleExportCsv = () => {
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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900">Sales Reports &amp; Analytics</h1>
          <p className="text-xs text-slate-500">
            Zero-lag offline aggregation • Export Excel-ready CSV anytime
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

      {/* KPI Grid */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Total Sales', value: formatINR(metrics.totalSales), sub: `${metrics.totalBills} bills` },
          { label: 'Average Bill', value: formatINR(metrics.avgBill), sub: 'Per completed invoice' },
          { label: 'GST Collected', value: formatINR(metrics.totalTax), sub: `Discounts: ${formatINR(metrics.totalDiscount)}` },
          { label: 'Pending Udhaar', value: formatINR(metrics.totalDue), sub: 'Receivable balance' },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">{kpi.label}</p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">{kpi.value}</p>
            <p className="mt-0.5 text-xs text-slate-500">{kpi.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Lightweight Pure SVG Bar Chart */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
              <TrendingUp className="h-4 w-4 text-emerald-600" />
              Daily Sales Trend (Last 10 Active Days)
            </h2>
          </div>

          {metrics.dailySeries.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              No sales data in the selected date range.
            </div>
          ) : (
            <div className="flex h-48 items-end gap-3 pt-4">
              {metrics.dailySeries.map(([date, amount]) => {
                const heightPct = Math.max(8, Math.round((amount / maxDaily) * 100))
                return (
                  <div key={date} className="flex flex-1 flex-col items-center gap-1.5">
                    <span className="text-[10px] font-bold text-slate-600">
                      {formatINR(amount)}
                    </span>
                    <div className="flex h-32 w-full items-end">
                      <div
                        style={{ height: `${heightPct}%` }}
                        className="w-full rounded-t-lg bg-blue-600 transition-all hover:bg-blue-700"
                      />
                    </div>
                    <span className="text-[10px] font-medium text-slate-500">
                      {date.slice(5)}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Payment Split + Top Products */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-3 text-sm font-extrabold text-slate-900">Payment Breakdown</h2>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {Object.entries(metrics.byMethod).map(([method, amt]) => (
                <div key={method} className="rounded-xl bg-slate-50 p-3">
                  <div className="font-bold uppercase text-slate-500">{method}</div>
                  <div className="mt-0.5 text-base font-extrabold text-slate-900">
                    {formatINR(amt)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-3 text-sm font-extrabold text-slate-900">Top Selling Items</h2>
            <div className="space-y-2">
              {metrics.topProducts.map((p) => (
                <div key={p.name} className="flex items-center justify-between text-xs">
                  <span className="truncate font-semibold text-slate-800">
                    {p.name} <span className="text-slate-400">({p.qty})</span>
                  </span>
                  <span className="font-bold text-emerald-700">{formatINR(p.revenue)}</span>
                </div>
              ))}
              {metrics.topProducts.length === 0 && (
                <p className="text-xs text-slate-400">No items sold yet.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
