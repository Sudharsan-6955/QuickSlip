import { Check } from 'lucide-react'

const coreFeatures = [
  { num: '01', title: '100% Offline Billing', desc: 'Bill seamlessly during internet outages via persistent IndexedDB + Service Worker.' },
  { num: '02', title: 'Smart Product Catalogue', desc: 'Organize by category, unit, SKU/barcode, default price & optional stock.' },
  { num: '03', title: 'Manual Price Flexibility', desc: 'Override selling rate right inside the cart for wholesale or custom orders.' },
  { num: '04', title: 'Advance & Udhaar Balance', desc: 'Record partial advance paid, track balance due, and settle dues in 1 click.' },
  { num: '05', title: 'GST & Flexible Discounts', desc: 'Apply flat ₹ or % discounts plus 0/5/12/18/28% GST slabs cleanly.' },
  { num: '06', title: '80mm / 58mm / A4 Receipts', desc: 'Instant print formatting for thermal rolls and full A4 tax invoices.' },
  { num: '07', title: 'Staff & Role Access', desc: 'Admin controls reports/settings; staff cashiers handle fast counter billing.' },
  { num: '08', title: '1-License = 1-Shop Lock', desc: 'Each Razorpay-verified License ID binds securely to 1 shop only.' },
  { num: '09', title: 'Sales Reports & CSV', desc: 'Daily trend charts, payment split, top items & Excel-ready CSV export.' },
  { num: '10', title: 'Cash, UPI, Card & Credit', desc: 'Track every payment mode accurately across daily summaries.' },
  { num: '11', title: 'Auto Daily Bill Numbers', desc: 'Prefix + date + sequential daily counter (#QS-261216-001).' },
  { num: '12', title: 'Receipt Branding', desc: 'Add compressed shop logo, tagline, GSTIN, dual phones & custom footer.' },
]

const uniqueZeroCostFeatures = [
  'Dynamic Offline UPI QR Code on Screen & Printed Receipts',
  '1-Click WhatsApp Receipt Text Sharing (No paid API needed)',
  'Hold / Park Active Bill & Serve Next Customer Instantly',
  'Barcode / SKU Enter-Key Quick Add to Cart',
  'CSV Bulk Product Importer (Upload 100s of items in seconds)',
  '4-Digit Quick PIN Screen Lock + 1-Click Full JSON Backup & Restore',
]

export default function Features() {
  return (
    <div className="bg-[#F4F6F9] py-16 text-slate-900">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
            18 Total Features
          </span>
          <h1 className="mt-3 text-3xl font-extrabold text-slate-900 sm:text-4xl">
            Every core POS feature + QuickSlip&apos;s office upgrades.
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Built for clear office legibility, zero bloat, and 1-shop license accountability.
          </p>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {coreFeatures.map((f) => (
            <div
              key={f.num}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-blue-300"
            >
              <span className="font-mono text-xs font-extrabold tracking-widest text-blue-700">
                {f.num}
              </span>
              <h2 className="mt-2 text-base font-extrabold text-slate-900">{f.title}</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{f.desc}</p>
            </div>
          ))}
        </div>

        <div className="mt-14 rounded-3xl border border-emerald-200 bg-white p-8 shadow-xs">
          <h2 className="text-xl font-extrabold text-slate-900">
            QuickSlip Exclusive Built-In Upgrades
          </h2>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {uniqueZeroCostFeatures.map((item) => (
              <div
                key={item}
                className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-800"
              >
                <Check className="h-4 w-4 shrink-0 text-emerald-600" />
                {item}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
