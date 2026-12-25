import { useEffect, useState } from 'react'
import { Download, IndianRupee, Receipt, Sparkles, TrendingUp } from 'lucide-react'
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

function shiftDate(days) {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

export default function ReportsPage({ shop }) {
  const [report, setReport] = useState(EMPTY_REPORT)
  const [preset, setPreset] = useState('all')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState(getTodayDate())

  useEffect(() => {
    getSalesReport(shop.id, startDate, endDate).then(setReport).catch(() => {})
  }, [shop.id, startDate, endDate])

  const applyPreset = (id) => {
    setPreset(id)
    const today = getTodayDate()
    if (id === 'today') {
      setStartDate(today)
      setEndDate(today)
    } else if (id === '7days') {
      setStartDate(shiftDate(-6))
      setEndDate(today)
    } else if (id === 'month') {
      setStartDate(`${today.slice(0, 8)}01`)
      setEndDate(today)
    } else {
      setStartDate('')
      setEndDate(today)
    }
  }

  const maxDaily = Math.max(...(report.dailySeries || []).map((d) => d.amount), 1)
  const paymentSum = Math.max(
    1,
    Number(report.cashTotal || 0) +
      Number(report.upiTotal || 0) +
      Number(report.cardTotal || 0) +
      Number(report.creditTotal || 0)
  )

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
      [
        'Bill Code',
        'Date',
        'Time',
        'Customer',
        'Phone',
        'Method',
        'Subtotal',
        'Discount',
        'GST',
        'Total',
        'Paid',
        'Balance Due',
      ],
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
    <div className="space-y-5">
      {/* Reference-style Header + Presets */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-[#FBF5EA] px-3 py-1 text-[11px] font-bold text-[#9A6B2F]">
            <Sparkles className="h-3.5 w-3.5 text-[#EA580C]" />
            Analytics
          </span>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#141413]">
            Sales Reports
          </h1>
          <p className="text-xs text-stone-500">
            Track revenue, payment mix &amp; top products from local SQLite aggregation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-[#E5D7C6] bg-white p-1 text-xs">
            {[
              { id: 'today', label: 'Today' },
              { id: '7days', label: '7 Days' },
              { id: 'month', label: 'Month' },
              { id: 'all', label: 'All Time' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p.id)}
                className={`rounded-lg px-2.5 py-1 font-bold transition ${
                  preset === p.id
                    ? 'bg-[#141413] text-white'
                    : 'text-stone-600 hover:text-[#141413]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <input
            type="date"
            value={startDate}
            onChange={(e) => {
              setPreset('custom')
              setStartDate(e.target.value)
            }}
            className="rounded-xl border border-[#E5D7C6] bg-white px-2.5 py-1.5 text-xs outline-none"
          />
          <span className="text-xs text-stone-400">to</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => {
              setPreset('custom')
              setEndDate(e.target.value)
            }}
            className="rounded-xl border border-[#E5D7C6] bg-white px-2.5 py-1.5 text-xs outline-none"
          />

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#EA580C] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#C2410C]"
          >
            <Download className="h-4 w-4" />
            Export Excel CSV
          </button>
        </div>
      </div>

      {/* 4 Reference KPI Cards */}
      <div className="qs-stagger-1 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 tabular-nums">
        <div className="rounded-2xl border border-[#2C2621] bg-[#141413] p-5 text-white shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold tracking-wider text-[#D4A359] uppercase">
              Total Revenue
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-[#EA580C]">
              <IndianRupee className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-extrabold">{formatINR(report.totalSales)}</p>
          <p className="mt-1 text-xs text-stone-400">{report.totalBills} completed bills</p>
        </div>

        <div className="rounded-2xl border border-[#E9DFD3] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold tracking-wider text-stone-500 uppercase">
              Total Bills
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FBF5EA] text-[#9A6B2F]">
              <Receipt className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#141413]">{report.totalBills}</p>
          <p className="mt-1 text-xs text-stone-500">Avg Bill: {formatINR(report.avgBill)}</p>
        </div>

        <div className="rounded-2xl border border-[#E9DFD3] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold tracking-wider text-stone-500 uppercase">
              GST Collected
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-50 text-[#EA580C]">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#141413]">{formatINR(report.totalTax)}</p>
          <p className="mt-1 text-xs text-stone-500">
            Discounts given: {formatINR(report.totalDiscount)}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E9DFD3] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold tracking-wider text-stone-500 uppercase">
              Pending Udhaar
            </span>
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-[#9A6B2F]">
              Receivable
            </span>
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#EA580C]">{formatINR(report.totalDue)}</p>
          <p className="mt-1 text-xs text-stone-500">Settle from Billing History tab</p>
        </div>
      </div>

      {/* Sales Overview + Payments Progress Bars */}
      <div className="qs-stagger-2 grid gap-4 lg:grid-cols-12 tabular-nums">
        <div className="rounded-2xl border border-[#E9DFD3] bg-white p-5 shadow-xs lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-extrabold text-[#141413]">Sales Overview</h2>
              <p className="text-xs text-stone-500">Daily sales trend (last 10 active days)</p>
            </div>
          </div>

          {report.dailySeries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E5D7C6] bg-[#FAF7F2] py-14 text-center text-xs text-stone-500">
              No sales data in this period yet.
            </div>
          ) : (
            <div className="flex h-48 items-end gap-3 pt-4">
              {report.dailySeries.map((row) => {
                const heightPct = Math.max(10, Math.round((row.amount / maxDaily) * 100))
                return (
                  <div key={row.date} className="flex flex-1 flex-col items-center gap-1.5">
                    <span className="text-[10px] font-bold text-[#141413]">
                      {formatINR(row.amount)}
                    </span>
                    <div className="flex h-32 w-full items-end">
                      <div
                        style={{ height: `${heightPct}%` }}
                        className="w-full rounded-t-lg bg-[#EA580C] transition-all hover:bg-[#C2410C]"
                      />
                    </div>
                    <span className="text-[10px] font-semibold text-stone-500">
                      {row.date.slice(5)}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#E9DFD3] bg-white p-5 shadow-xs lg:col-span-5">
          <h2 className="text-base font-extrabold text-[#141413]">Payments</h2>
          <p className="mb-4 text-xs text-stone-500">Collection split across modes</p>

          <div className="space-y-4">
            {[
              { label: 'Cash', val: report.cashTotal, bar: 'bg-[#141413]' },
              { label: 'UPI', val: report.upiTotal, bar: 'bg-[#EA580C]' },
              { label: 'Card', val: report.cardTotal, bar: 'bg-[#9A6B2F]' },
              { label: 'Credit / Udhaar', val: report.creditTotal, bar: 'bg-amber-500' },
            ].map((m) => {
              const pct = report.totalSales > 0 ? Math.round((Number(m.val || 0) / paymentSum) * 100) : 0
              return (
                <div key={m.label}>
                  <div className="mb-1 flex items-center justify-between text-xs font-bold">
                    <span className="text-stone-700">{m.label}</span>
                    <span className="text-[#141413]">{formatINR(m.val)}</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#F5EFE6]">
                    <div
                      style={{ width: `${Math.min(100, pct)}%` }}
                      className={`h-full rounded-full transition-all ${m.bar}`}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Top Selling Products */}
      <div className="qs-stagger-3 rounded-2xl border border-[#E9DFD3] bg-white p-5 shadow-xs tabular-nums">
        <h2 className="mb-3 text-base font-extrabold text-[#141413]">Top Selling Products</h2>
        {(report.topProducts || []).length === 0 ? (
          <p className="py-6 text-center text-xs text-stone-500">
            Top products will appear here once you complete bills.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {report.topProducts.slice(0, 6).map((item, idx) => (
              <div
                key={item.name}
                className="flex items-center justify-between rounded-xl border border-[#E9DFD3] bg-[#FAF7F2] p-3 text-xs"
              >
                <div className="min-w-0 pr-2">
                  <div className="truncate font-extrabold text-[#141413]">
                    #{idx + 1} {item.name}
                  </div>
                  <div className="text-[11px] text-stone-500">{item.quantity} units sold</div>
                </div>
                <div className="shrink-0 font-extrabold text-[#EA580C]">
                  {formatINR(item.revenue)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
