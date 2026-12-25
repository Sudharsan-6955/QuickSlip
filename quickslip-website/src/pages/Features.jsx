import { Check } from 'lucide-react'

const coreFeatures = [
  { num: '01', title: '100% Offline SQLite DB', desc: 'Bill seamlessly during internet outages via local disk SQLite with WAL + 14-day rolling backups.' },
  { num: '02', title: 'Smart Product Catalogue', desc: 'Organize by category, unit, SKU/barcode, default price & optional stock with out-of-stock badges.' },
  { num: '03', title: 'Manual Rate & ₹0 Guard', desc: 'Override selling rate inside the cart, with a safety prompt if any item is left at ₹0.' },
  { num: '04', title: 'Advance, Udhaar & Void Restore', desc: 'Track partial advance paid, settle dues in 1 click, and auto-restore stock if a bill is voided.' },
  { num: '05', title: 'CGST + SGST & Discounts', desc: 'Apply flat ₹ or % discounts plus automatic CGST + SGST split on thermal & PDF receipts.' },
  { num: '06', title: '80mm / 58mm / A4 Receipts', desc: 'Instant print formatting for thermal rolls and full A4 tax invoices.' },
  { num: '07', title: 'Staff & Credential Reset', desc: 'Admin manages reports/settings and can reset any staff password or 4-digit PIN anytime.' },
  { num: '08', title: '1-License = 1-PC Lock', desc: 'Each Razorpay-verified License ID binds securely to 1 Windows PC hardware fingerprint.' },
  { num: '09', title: 'Sales Reports & CSV', desc: 'Preset filters (Today / 7 Days / Month), daily chart, payment bars & Excel-ready CSV export.' },
  { num: '10', title: 'Cash Change Calculator', desc: 'Quick ₹100 / ₹200 / ₹500 tender buttons calculate exact balance change to return.' },
  { num: '11', title: 'Returning Customer Lookup', desc: 'Typing a regular customer’s mobile number automatically recalls their name at the counter.' },
  { num: '12', title: 'Forgot Admin Login Recovery', desc: 'Recover forgotten username or reset admin password/PIN locally using License ID + Phone.' },
]

const uniqueZeroCostFeatures = [
  'Dynamic Offline UPI QR Code on Screen, Printed Receipt & Exported PDF',
  'WhatsApp PDF Generator + Clipboard Copy + Auto-Open Customer Chat Toggle',
  'Hold / Park Active Bill (F8) & Keyboard Shortcuts (F2 Search, F9 Complete)',
  'Barcode / SKU Enter-Key Quick Add + POS Beep Sound',
  'CSV Sample Template Downloader + Bulk Product Importer',
  'In-App One-Click Auto-Updater ("Download & Restart to Update")',
]

export default function Features() {
  return (
    <div className="bg-[#FAF7F2] py-16 text-[#141413]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <span className="rounded-full border border-amber-200 bg-[#FBF5EA] px-3 py-1 text-xs font-bold text-[#9A6B2F]">
            20+ Built-In Features
          </span>
          <h1 className="mt-3 text-3xl font-extrabold text-[#141413] sm:text-4xl">
            Every core POS feature + QuickSlip&apos;s executive upgrades.
          </h1>
          <p className="mt-2 text-sm text-stone-600">
            Designed for clear counter legibility, zero lag, and 1-PC hardware license security.
          </p>
        </div>

        <div className="qs-stagger-1 mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {coreFeatures.map((f) => (
            <div
              key={f.num}
              className="rounded-2xl border border-[#E9DFD3] bg-white p-6 shadow-xs transition hover:border-[#EA580C]/50"
            >
              <span className="font-mono text-xs font-extrabold tracking-widest text-[#EA580C]">
                {f.num}
              </span>
              <h2 className="mt-2 text-base font-extrabold text-[#141413]">{f.title}</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-stone-600">{f.desc}</p>
            </div>
          ))}
        </div>

        <div className="qs-stagger-2 mt-14 rounded-3xl border border-[#2C2621] bg-[#141413] p-8 text-white shadow-md">
          <h2 className="text-xl font-extrabold text-white">
            QuickSlip Exclusive Zero-Cost Upgrades
          </h2>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {uniqueZeroCostFeatures.map((item) => (
              <div
                key={item}
                className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-xs font-semibold text-stone-100"
              >
                <Check className="h-4 w-4 shrink-0 text-[#EA580C]" />
                {item}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
