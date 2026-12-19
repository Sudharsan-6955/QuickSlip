import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BarChart3, Package, Receipt, ShieldCheck } from 'lucide-react'
import { APP_URL } from '../components/Navbar'

const tabs = [
  {
    id: 'billing',
    label: 'Fast Billing Desk',
    icon: Receipt,
    title: 'Tap, Scan or Custom-Add in Milliseconds',
    desc: 'Search products by name or barcode SKU, hold active bills when needed, apply flat/% discounts, GST, and accept Cash, UPI, Card or Udhaar.',
    highlights: ['Category quick filters', 'Hold / Park bills', 'Live GST & balance due'],
  },
  {
    id: 'receipt',
    label: 'Thermal & UPI QR',
    icon: ShieldCheck,
    title: '80mm / 58mm Thermal + A4 + WhatsApp',
    desc: 'Print crisp thermal receipts with your compressed shop logo, GSTIN, itemized breakdown, and an auto-generated exact-amount UPI QR code.',
    highlights: ['58mm, 80mm & A4 modes', 'Offline UPI QR generation', '1-Click WhatsApp text share'],
  },
  {
    id: 'products',
    label: 'Catalogue & CSV',
    icon: Package,
    title: 'Smart Inventory & CSV Bulk Upload',
    desc: 'Track optional stock counts with automatic deduction on sale, low-stock highlights, and import hundreds of items from Excel CSV.',
    highlights: ['Low-stock alerts', 'Optional manual pricing', 'Bulk CSV importer'],
  },
  {
    id: 'reports',
    label: 'Reports & Backup',
    icon: BarChart3,
    title: 'Instant Analytics & Portable JSON Backup',
    desc: 'View daily revenue trends, Cash/UPI/Card splits, top-selling products, export Excel CSVs, and back up your entire shop database to JSON.',
    highlights: ['Clean office bar chart', 'Excel UTF-8 CSV export', '1-Click JSON backup/restore'],
  },
]

export default function Screenshots() {
  const [active, setActive] = useState('billing')
  const current = tabs.find((t) => t.id === active) || tabs[0]

  return (
    <div className="bg-[#F4F6F9] py-16 text-slate-900">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="text-center">
          <h1 className="text-3xl font-extrabold text-slate-900 sm:text-4xl">
            Inside QuickSlip POS
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Clean office daylight interface — built for clarity and zero fatigue.
          </p>
        </div>

        <div className="mt-10 flex flex-wrap justify-center gap-2">
          {tabs.map((tab) => {
            const Icon = tab.icon
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActive(tab.id)}
                className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition ${
                  active === tab.id
                    ? 'border-blue-700 bg-blue-700 text-white shadow-xs'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            )
          })}
        </div>

        <div className="mt-8 grid items-center gap-8 rounded-3xl border border-slate-200 bg-white p-8 shadow-xs md:grid-cols-2">
          <div className="space-y-4">
            <span className="rounded-lg bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
              {current.label}
            </span>
            <h2 className="text-2xl font-extrabold text-slate-900">{current.title}</h2>
            <p className="text-sm leading-relaxed text-slate-600">{current.desc}</p>
            <ul className="space-y-2 text-xs font-medium text-slate-700">
              {current.highlights.map((h) => (
                <li key={h} className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-emerald-600" />
                  {h}
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2 pt-2">
              <Link
                to="/download"
                className="rounded-xl bg-blue-700 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-blue-800"
              >
                Get ₹2 Shop License →
              </Link>
              <a
                href={APP_URL}
                target="_blank"
                rel="noreferrer"
                className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
              >
                Open Sandbox Demo
              </a>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 font-mono text-xs text-slate-700">
            <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-2 text-blue-700">
              <span className="font-bold">QUICKSLIP // {current.id.toUpperCase()}</span>
              <span className="font-bold text-emerald-700">PERSISTENT DB</span>
            </div>
            <div className="space-y-2.5">
              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <div className="text-[10px] text-slate-400">STATUS</div>
                <div className="font-bold text-slate-900">Ready &lt; 50ms response time</div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <div className="text-[10px] text-slate-400">HIGHLIGHT</div>
                <div className="font-bold text-blue-700">{current.highlights[0]}</div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <div className="text-[10px] text-slate-400">LICENSE POLICY</div>
                <div className="font-bold text-emerald-700">
                  1 Unique License ID = 1 Shop (₹2 via Razorpay)
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
