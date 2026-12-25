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
    desc: 'Search products by name or barcode SKU (F2), hold active bills (F8), calculate exact cash change, apply CGST+SGST & discounts, and complete bills cleanly (F9).',
    highlights: ['Category quick filters + Out-of-stock badges', 'Cash balance change calculator', 'Returning customer phone auto-fill'],
  },
  {
    id: 'receipt',
    label: 'Thermal, PDF & UPI QR',
    icon: ShieldCheck,
    title: '80mm / 58mm Thermal + A4 + WhatsApp PDF',
    desc: 'Print crisp receipts with your shop logo, GSTIN, CGST+SGST breakup, auto UPI QR code, or copy the generated PDF directly to clipboard for WhatsApp.',
    highlights: ['58mm, 80mm & A4 modes', 'Offline UPI QR generation', 'WhatsApp PDF copy + Open Folder'],
  },
  {
    id: 'products',
    label: 'Catalogue & CSV',
    icon: Package,
    title: 'Smart Inventory & Sample CSV Bulk Upload',
    desc: 'Track optional stock counts with automatic deduction on sale (and auto-restore on void), download a Sample CSV template, and import 100s of items in seconds.',
    highlights: ['Out-of-stock & low-stock pills', '1-click Sample CSV template', 'Bulk CSV importer'],
  },
  {
    id: 'reports',
    label: 'Reports & Backup',
    icon: BarChart3,
    title: 'Instant Analytics & Disk SQLite Backups',
    desc: 'View daily revenue trends, Cash/UPI/Card/Udhaar progress bars, top-selling products, export Excel CSVs, and save full `.db` backups to USB anytime.',
    highlights: ['Today / 7-Day / Month filters', 'Excel UTF-8 CSV export', '1-Click SQLite .db backup/restore'],
  },
]

export default function Screenshots() {
  const [active, setActive] = useState('billing')
  const current = tabs.find((t) => t.id === active) || tabs[0]

  return (
    <div className="bg-[#FAF7F2] py-16 text-[#141413]">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="text-center">
          <span className="rounded-full border border-amber-200 bg-[#FBF5EA] px-3 py-1 text-xs font-bold text-[#9A6B2F]">
            Interactive Overview
          </span>
          <h1 className="mt-3 text-3xl font-extrabold text-[#141413] sm:text-4xl">
            Inside QuickSlip POS v1.0.4
          </h1>
          <p className="mt-2 text-sm text-stone-600">
            Executive Burnt Orange, Obsidian Black &amp; Golden Brown workspace crafted for zero eye fatigue.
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
                    ? 'border-[#141413] bg-[#141413] text-white shadow-xs'
                    : 'border-[#E5D7C6] bg-white text-stone-600 hover:bg-[#FBF5EA] hover:text-[#141413]'
                }`}
              >
                <Icon className={`h-4 w-4 ${active === tab.id ? 'text-[#EA580C]' : ''}`} />
                {tab.label}
              </button>
            )
          })}
        </div>

        <div
          key={current.id}
          className="qs-animate-page mt-8 grid items-center gap-8 rounded-3xl border border-[#E9DFD3] bg-white p-8 shadow-sm md:grid-cols-2"
        >
          <div className="space-y-4">
            <span className="rounded-lg border border-amber-200 bg-[#FBF5EA] px-3 py-1 text-xs font-bold text-[#9A6B2F]">
              {current.label}
            </span>
            <h2 className="text-2xl font-extrabold text-[#141413]">{current.title}</h2>
            <p className="text-sm leading-relaxed text-stone-600">{current.desc}</p>
            <ul className="space-y-2 text-xs font-semibold text-stone-700">
              {current.highlights.map((h) => (
                <li key={h} className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[#EA580C]" />
                  {h}
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2 pt-2">
              <Link
                to="/download"
                className="rounded-xl bg-[#EA580C] px-5 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#C2410C]"
              >
                Get ₹2 Shop License →
              </Link>
              <a
                href={APP_URL}
                target="_blank"
                rel="noreferrer"
                className="rounded-xl border border-[#E5D7C6] bg-[#FAF7F2] px-5 py-2.5 text-xs font-bold text-[#141413] transition hover:bg-[#FBF5EA]"
              >
                Open Sandbox Demo
              </a>
            </div>
          </div>

          <div className="rounded-2xl border border-[#2C2621] bg-[#141413] p-6 font-mono text-xs text-white">
            <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2 text-[#D4A359]">
              <span className="font-bold">QUICKSLIP // {current.id.toUpperCase()}</span>
              <span className="font-bold text-emerald-400">DISK SQLITE</span>
            </div>
            <div className="space-y-2.5">
              <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                <div className="text-[10px] text-stone-400">PERFORMANCE</div>
                <div className="font-bold text-white">Compiled Rust IPC &lt; 10ms response</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                <div className="text-[10px] text-stone-400">HIGHLIGHT</div>
                <div className="font-bold text-[#FB923C]">{current.highlights[0]}</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                <div className="text-[10px] text-stone-400">LICENSE POLICY</div>
                <div className="font-bold text-emerald-400">
                  1 Unique License ID = 1 PC (₹2 via Razorpay)
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
