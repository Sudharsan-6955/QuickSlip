import { useEffect, useState } from 'react'
import {
  ArrowUpRight,
  ChevronRight,
  IndianRupee,
  Package,
  Plus,
  Receipt,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import { getBillsByShop, getProductsByShop } from '../api/desktopApi'
import { formatINR, getTodayDate } from '../utils/format'

function getGreeting() {
  const hr = new Date().getHours()
  if (hr < 12) return 'Good morning'
  if (hr < 17) return 'Good afternoon'
  return 'Good evening'
}

export default function DashboardPage({ shop, user, onNavigate }) {
  const [bills, setBills] = useState([])
  const [productsCount, setProductsCount] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    const load = async () => {
      setLoading(true)
      try {
        const [billList, prodList] = await Promise.all([
          getBillsByShop(shop.id),
          getProductsByShop(shop.id),
        ])
        if (!active) return
        setBills(billList || [])
        setProductsCount((prodList || []).length)
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [shop.id])

  const today = getTodayDate()
  const activeBills = bills.filter((b) => b.status !== 'void')
  const todayBills = activeBills.filter((b) => b.billDate === today)
  const todaySales = todayBills.reduce((s, b) => s + Number(b.total || 0), 0)
  const recentFive = activeBills.slice(0, 5)
  const pendingDue = activeBills.reduce((s, b) => s + Number(b.balanceDue || 0), 0)

  return (
    <div className="qs-animate-page space-y-5">
      {/* Greeting Banner matching Reference */}
      <section className="relative overflow-hidden rounded-2xl border border-[#E9DFD3] bg-white p-6 shadow-xs">
        <div className="pointer-events-none absolute -right-14 -top-14 z-0 h-52 w-52 rounded-full border-[18px] border-[#F6ECDE] opacity-60" />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-[#FBF5EA] px-3 py-1 text-[11px] font-bold text-[#9A6B2F]">
              <Sparkles className="h-3.5 w-3.5 text-[#EA580C]" />
              Your shop at a glance
            </span>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-[#141413] sm:text-3xl">
              {getGreeting()}, {user?.displayName || user?.username}
            </h1>
            <p className="mt-1 text-sm text-stone-500">
              Here&apos;s what&apos;s happening with <span className="font-semibold text-[#9A6B2F]">{shop.shopName}</span> today. Everything important, right where you need it.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('billing')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#EA580C] px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#C2410C]"
            >
              <Plus className="h-4 w-4" />
              New Counter Bill
            </button>
            <button
              type="button"
              onClick={() => onNavigate('products')}
              className="inline-flex items-center gap-2 rounded-xl border border-[#E5D7C6] bg-[#FBF5EA] px-4 py-2.5 text-xs font-bold text-[#141413] transition hover:bg-amber-50"
            >
              <Package className="h-4 w-4 text-[#9A6B2F]" />
              Manage Catalogue
            </button>
          </div>
        </div>
      </section>

      {/* 3 Reference KPI Stat Cards */}
      <section className="qs-stagger-1 grid gap-4 md:grid-cols-3">
        <div className="relative overflow-hidden rounded-2xl border border-[#E9DFD3] bg-white p-5 shadow-xs transition hover:border-orange-200">
          <div className="pointer-events-none absolute -right-6 -top-6 z-0 h-20 w-20 rounded-full bg-[#FBF5EA] opacity-55" />
          <div className="relative z-10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-50 text-[#EA580C]">
                <IndianRupee className="h-4 w-4" />
              </span>
              <span className="text-[11px] font-bold tracking-wider text-stone-500 uppercase">
                Today&apos;s Sales
              </span>
            </div>
            <span className="rounded-full bg-[#FBF5EA] px-2.5 py-0.5 text-[11px] font-bold text-[#9A6B2F]">
              Today
            </span>
          </div>
          <div className="relative z-10 mt-4 text-3xl font-extrabold tracking-tight text-[#141413] tabular-nums">
            {loading ? '...' : formatINR(todaySales)}
          </div>
          <div className="relative z-10 mt-2 flex items-center gap-1.5 text-xs text-stone-500">
            <TrendingUp className="h-3.5 w-3.5 text-[#EA580C]" />
            <span>Total completed sales today</span>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-[#E9DFD3] bg-white p-5 shadow-xs transition hover:border-amber-300">
          <div className="pointer-events-none absolute -right-6 -top-6 z-0 h-20 w-20 rounded-full bg-amber-50 opacity-55" />
          <div className="relative z-10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-[#9A6B2F]">
                <Receipt className="h-4 w-4" />
              </span>
              <span className="text-[11px] font-bold tracking-wider text-stone-500 uppercase">
                Today&apos;s Bills
              </span>
            </div>
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-[#9A6B2F]">
              {todayBills.length} bills
            </span>
          </div>
          <div className="relative z-10 mt-4 text-3xl font-extrabold tracking-tight text-[#141413] tabular-nums">
            {loading ? '...' : todayBills.length}
          </div>
          <div className="relative z-10 mt-2 text-xs text-stone-500">
            Billing activity recorded today
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('products')}
          className="relative overflow-hidden rounded-2xl border border-[#E9DFD3] bg-white p-5 text-left shadow-xs transition hover:border-[#EA580C]/40"
        >
          <div className="pointer-events-none absolute -right-6 -top-6 z-0 h-20 w-20 rounded-full bg-[#F5EFE6] opacity-55" />
          <div className="relative z-10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#141413] text-white">
                <Package className="h-4 w-4" />
              </span>
              <span className="text-[11px] font-bold tracking-wider text-stone-500 uppercase">
                Products
              </span>
            </div>
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#FBF5EA] text-[#9A6B2F]">
              <ArrowUpRight className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="relative z-10 mt-4 text-3xl font-extrabold tracking-tight text-[#141413] tabular-nums">
            {loading ? '...' : productsCount}
          </div>
          <div className="relative z-10 mt-2 text-xs text-stone-500">
            Products available for rapid billing
          </div>
        </button>
      </section>

      {/* Recent Bills + Shop Status Split */}
      <section className="qs-stagger-2 grid gap-4 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E9DFD3] bg-white p-5 shadow-xs lg:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold text-[#141413]">Recent Bills</h2>
                <span className="rounded-md bg-[#FBF5EA] px-2 py-0.5 text-[11px] font-bold text-[#9A6B2F]">
                  Latest 5
                </span>
              </div>
              <p className="text-xs text-stone-500">Your latest counter billing activity</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate(user?.role === 'admin' ? 'history' : 'billing')}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#EA580C] hover:underline"
            >
              View all <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {recentFive.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E5D7C6] bg-[#FAF7F2] py-10 text-center">
              <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[#9A6B2F] shadow-xs">
                <Receipt className="h-5 w-5" />
              </div>
              <p className="text-sm font-extrabold text-[#141413]">No bills yet</p>
              <p className="mt-1 text-xs text-stone-500">
                Create your first bill and it will appear here automatically.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('billing')}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#141413] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#EA580C]"
              >
                <Plus className="h-3.5 w-3.5" />
                Create First Bill
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#F1E8DC]">
              {recentFive.map((b) => (
                <div
                  key={b.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-extrabold text-[#141413]">
                        #{b.billCode || b.billNumber}
                      </span>
                      <span className="rounded bg-[#FBF5EA] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#9A6B2F]">
                        {b.paymentMethod}
                      </span>
                      {Number(b.balanceDue) > 0 && (
                        <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                          Due {formatINR(b.balanceDue)}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-stone-500">
                      {b.customerName || 'Walk-in Customer'} • {b.billDate} {b.billTime}
                    </p>
                  </div>
                  <div className="font-extrabold text-[#141413] tabular-nums">
                    {formatINR(b.total)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4 lg:col-span-4">
          <div className="rounded-2xl border border-[#E9DFD3] bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm font-extrabold text-[#141413]">Shop status</h3>
                  <p className="text-[11px] text-stone-500">Everything is ready</p>
                </div>
              </div>
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                Active
              </span>
            </div>

            <div className="mt-4 space-y-2.5 border-t border-[#F1E8DC] pt-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-stone-500">Products</span>
                <span className="font-extrabold text-[#141413] tabular-nums">{productsCount}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-stone-500">Bills today</span>
                <span className="font-extrabold text-[#141413] tabular-nums">{todayBills.length}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-stone-500">Total active bills</span>
                <span className="font-extrabold text-[#141413] tabular-nums">{activeBills.length}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-stone-500">Pending Udhaar</span>
                <span className="font-extrabold text-[#EA580C] tabular-nums">
                  {formatINR(pendingDue)}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#2C2621] bg-[#141413] p-5 text-white shadow-xs">
            <div className="text-[10px] font-bold uppercase tracking-widest text-[#D4A359]">
              Quick Keyboard Tips
            </div>
            <ul className="mt-2.5 space-y-1.5 text-xs text-stone-300">
              <li className="flex justify-between">
                <span>Focus Product Search</span>
                <kbd className="rounded bg-stone-800 px-1.5 py-0.5 font-mono text-[10px] text-orange-300">F2</kbd>
              </li>
              <li className="flex justify-between">
                <span>Park / Hold Bill</span>
                <kbd className="rounded bg-stone-800 px-1.5 py-0.5 font-mono text-[10px] text-orange-300">F8</kbd>
              </li>
              <li className="flex justify-between">
                <span>Complete &amp; Save Bill</span>
                <kbd className="rounded bg-stone-800 px-1.5 py-0.5 font-mono text-[10px] text-orange-300">F9</kbd>
              </li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  )
}
