import { Link } from 'react-router-dom'
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  KeyRound,
  Printer,
  QrCode,
  ShieldCheck,
  Smartphone,
  WifiOff,
} from 'lucide-react'

export default function Home() {
  return (
    <div className="bg-[#F4F6F9] text-slate-900">
      {/* HERO */}
      <section className="border-b border-slate-200 bg-white pb-16 pt-14 sm:pt-20">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1.5 text-xs font-bold text-blue-700">
              <KeyRound className="h-3.5 w-3.5" />
              Native Windows .exe (~12 MB) • Disk SQLite • 1 ID = 1 PC
            </div>

            <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-5xl">
              Crisp, zero-lag desktop billing built for{' '}
              <span className="text-blue-700">real office &amp; shop counters.</span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-slate-600">
              QuickSlip replaces heavy 244 MB installers with a fast compiled Windows `.exe` backed
              by real local SQLite storage and automatic daily backups. Print 80mm/58mm/A4
              receipts, generate live UPI QR codes, and manage Udhaar dues offline.
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                to="/download"
                className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-6 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-800"
              >
                Register &amp; Download .exe (₹2)
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/features"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
              >
                Explore All 18 Features
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-4 border-t border-slate-200 pt-6 text-xs">
              <div>
                <div className="text-xl font-extrabold text-blue-700">~12 MB</div>
                <div className="text-slate-500">Lightweight .exe</div>
              </div>
              <div>
                <div className="text-xl font-extrabold text-emerald-600">SQLite</div>
                <div className="text-slate-500">Zero-loss disk DB</div>
              </div>
              <div>
                <div className="text-xl font-extrabold text-slate-900">1 ID = 1 PC</div>
                <div className="text-slate-500">Hardware locked</div>
              </div>
            </div>
          </div>

          {/* Clean Office Invoice Preview Card */}
          <div className="lg:col-span-6">
            <div className="rounded-3xl border border-slate-200 bg-[#F8FAFC] p-5 shadow-md">
              <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
                  <span className="font-mono text-xs font-bold text-slate-800">
                    QuickSlip POS • #QS-261216-042
                  </span>
                </div>
                <span className="rounded-md bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                  Offline Ready
                </span>
              </div>

              <div className="space-y-2 text-xs tabular-nums">
                {[
                  { name: 'Ponni Boiled Rice 5kg', qty: '1 pack', amt: '₹360.00' },
                  { name: 'Filter Coffee Powder 250g', qty: '2 pack', amt: '₹290.00' },
                  { name: 'Cold Pressed Gingelly Oil 1L', qty: '1 litre', amt: '₹410.00' },
                ].map((row) => (
                  <div
                    key={row.name}
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3"
                  >
                    <div>
                      <div className="font-bold text-slate-900">{row.name}</div>
                      <div className="text-[11px] text-slate-500">{row.qty}</div>
                    </div>
                    <div className="font-extrabold text-slate-900">{row.amt}</div>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex items-center justify-between rounded-2xl bg-blue-700 p-4 text-white tabular-nums">
                <div>
                  <div className="text-[11px] font-semibold uppercase text-blue-100">
                    Grand Total (incl. GST)
                  </div>
                  <div className="text-2xl font-extrabold">₹1,060.00</div>
                </div>
                <div className="rounded-xl bg-white px-4 py-2 text-xs font-extrabold text-blue-700">
                  Print + UPI QR
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CORE OFFICE ADVANTAGES */}
      <section className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-10 max-w-2xl">
            <h2 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Built for clarity, speed, and zero clutter.
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              High-contrast typography with aligned rupee figures makes 8-hour billing shifts easy
              on the eyes.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: WifiOff,
                title: '100% Offline Persistent Storage',
                desc: 'Stores bills, products & logos locally using persistent IndexedDB. Keeps running smoothly even if internet drops.',
              },
              {
                icon: QrCode,
                title: 'Auto Dynamic UPI QR',
                desc: 'Generates an exact-amount UPI QR code right on the screen & printed receipt — zero third-party API fees.',
              },
              {
                icon: Printer,
                title: '80mm / 58mm Thermal & A4',
                desc: 'Clean print formatting for thermal receipt rolls, full A4 tax invoices, plus 1-click WhatsApp text bills.',
              },
              {
                icon: Cpu,
                title: 'Runs Smoothly on 4 GB RAM PCs',
                desc: 'Zero 244 MB Chromium bloat or background Express HTTP server eating memory. Opens in under 1 second.',
              },
              {
                icon: Smartphone,
                title: 'Installable PC & Mobile App',
                desc: 'Install as a standalone desktop window in Chrome/Edge or add to home screen on Android tablets & phones.',
              },
              {
                icon: ShieldCheck,
                title: '1-Shop License + JSON Backup',
                desc: 'Unique Razorpay-verified License ID per shop, plus 1-click portable `.quickslip.json` backup & Excel CSV export.',
              },
            ].map((card) => {
              const Icon = card.icon
              return (
                <div
                  key={card.title}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-blue-300"
                >
                  <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-extrabold text-slate-900">{card.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">{card.desc}</p>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* 1-SHOP LICENSING BANNER */}
      <section className="pb-16">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="rounded-3xl border border-blue-200 bg-white p-8 shadow-sm sm:p-10">
            <div className="grid gap-8 md:grid-cols-2 md:items-center">
              <div>
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                  Simple &amp; Transparent Licensing
                </span>
                <h2 className="mt-3 text-2xl font-extrabold text-slate-900 sm:text-3xl">
                  Register for ₹2, unlock your unique Shop License ID.
                </h2>
                <p className="mt-2 text-sm text-slate-600">
                  Each License ID activates 1 dedicated shop. Opening a second branch or another
                  store? Simply register again for ₹2 to get a new unique License ID.
                </p>
              </div>
              <ul className="space-y-2.5 text-sm text-slate-700">
                {[
                  'Instant Razorpay confirmation & License ID',
                  'Hold / Park Bills & Resume Anytime',
                  'Udhaar / Advance Balance Due Settlement',
                  'CSV Bulk Product Import (500+ items)',
                  '4-Digit Quick PIN Screen Lock',
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2.5 font-medium">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
