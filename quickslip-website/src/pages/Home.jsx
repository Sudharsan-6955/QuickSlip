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
    <div className="bg-[#FAF7F2] text-[#141413]">
      {/* HERO */}
      <section className="border-b border-[#E9DFD3] bg-white pb-16 pt-14 sm:pt-20">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-[#FBF5EA] px-3.5 py-1.5 text-xs font-bold text-[#9A6B2F]">
              <KeyRound className="h-3.5 w-3.5 text-[#EA580C]" />
              Native Windows .exe (~4.2 MB) • Disk SQLite • 1 ID = 1 PC
            </div>

            <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-[#141413] sm:text-5xl">
              Executive, zero-lag billing crafted for{' '}
              <span className="text-[#EA580C]">real office &amp; shop counters.</span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-stone-600">
              QuickSlip replaces heavy 244 MB installers with a fast compiled Windows `.exe` backed
              by real local SQLite storage and automatic 14-day backups. Print 80mm/58mm/A4
              receipts, generate live UPI QR codes, copy PDF bills for WhatsApp, and recover
              logins offline.
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                to="/download"
                className="inline-flex items-center gap-2 rounded-xl bg-[#EA580C] px-6 py-3.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#C2410C]"
              >
                Register &amp; Download .exe (₹2)
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/features"
                className="inline-flex items-center gap-2 rounded-xl border border-[#E5D7C6] bg-[#FAF7F2] px-6 py-3.5 text-sm font-bold text-[#141413] transition hover:bg-[#FBF5EA]"
              >
                Explore All 20+ Features
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-4 border-t border-[#E9DFD3] pt-6 text-xs">
              <div>
                <div className="text-xl font-extrabold text-[#EA580C]">~4.2 MB</div>
                <div className="text-stone-500">Tiny Windows .exe</div>
              </div>
              <div>
                <div className="text-xl font-extrabold text-emerald-700">SQLite</div>
                <div className="text-stone-500">Zero-loss disk DB</div>
              </div>
              <div>
                <div className="text-xl font-extrabold text-[#9A6B2F]">1 ID = 1 PC</div>
                <div className="text-stone-500">Hardware locked</div>
              </div>
            </div>
          </div>

          {/* Executive POS Preview Card */}
          <div className="qs-stagger-1 lg:col-span-6">
            <div className="rounded-3xl border border-[#E9DFD3] bg-[#FAF7F2] p-5 shadow-lg">
              <div className="mb-4 flex items-center justify-between border-b border-[#E5D7C6] pb-3">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#EA580C]" />
                  <span className="font-mono text-xs font-bold text-[#141413]">
                    QuickSlip POS v1.0.4 • #QS-261225-042
                  </span>
                </div>
                <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                  Disk SQLite Ready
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
                    className="flex items-center justify-between rounded-xl border border-[#E9DFD3] bg-white px-4 py-3"
                  >
                    <div>
                      <div className="font-bold text-[#141413]">{row.name}</div>
                      <div className="text-[11px] text-stone-500">{row.qty}</div>
                    </div>
                    <div className="font-extrabold text-[#141413]">{row.amt}</div>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex items-center justify-between rounded-2xl border border-[#2C2621] bg-[#141413] p-4 text-white tabular-nums">
                <div>
                  <div className="text-[11px] font-semibold uppercase text-[#D4A359]">
                    Grand Total (CGST + SGST incl.)
                  </div>
                  <div className="text-2xl font-extrabold text-[#FB923C]">₹1,060.00</div>
                </div>
                <div className="rounded-xl bg-[#EA580C] px-4 py-2 text-xs font-extrabold text-white">
                  Print + UPI QR + PDF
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
            <span className="rounded-full border border-amber-200 bg-[#FBF5EA] px-3 py-1 text-[11px] font-bold text-[#9A6B2F]">
              Built for Everyday Reliability
            </span>
            <h2 className="mt-3 text-2xl font-extrabold text-[#141413] sm:text-3xl">
              Built for clarity, speed, and zero clutter.
            </h2>
            <p className="mt-2 text-sm text-stone-600">
              High-contrast warm typography with aligned rupee figures makes 8-hour billing shifts
              effortless in both Office Light and Obsidian Dark modes.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: WifiOff,
                title: '100% Offline Disk SQLite',
                desc: 'Atomic WAL + synchronous disk writes with 14-day automatic rolling backups. Power cuts never lose a single bill.',
              },
              {
                icon: QrCode,
                title: 'Auto Dynamic UPI QR',
                desc: 'Generates an exact-amount UPI QR code right on the screen, printed bill & WhatsApp PDF — zero API fees.',
              },
              {
                icon: Printer,
                title: '80mm / 58mm Thermal & A4',
                desc: 'Crisp thermal formatting with CGST+SGST split, WhatsApp PDF clipboard copy, and 1-click Print.',
              },
              {
                icon: Cpu,
                title: 'Fast on 4 GB / 8 GB RAM PCs',
                desc: 'Zero 244 MB Chromium bloat. Native Rust + Windows WebView2 opens in under 1 second on standard office laptops.',
              },
              {
                icon: Smartphone,
                title: 'In-App Updates & Dark Mode',
                desc: 'Built-in GitHub Release auto-updater ("Download & Restart") plus Obsidian Dark Mode for night counters.',
              },
              {
                icon: ShieldCheck,
                title: '1-PC Lock + Login Recovery',
                desc: 'Unique Razorpay License ID bound to 1 PC hardware fingerprint, plus self-service Forgot Username/Password recovery.',
              },
            ].map((card) => {
              const Icon = card.icon
              return (
                <div
                  key={card.title}
                  className="rounded-2xl border border-[#E9DFD3] bg-white p-6 shadow-xs transition hover:border-[#EA580C]/50"
                >
                  <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-[#FBF5EA] text-[#EA580C]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-extrabold text-[#141413]">{card.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-stone-600">{card.desc}</p>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* 1-SHOP LICENSING BANNER */}
      <section className="pb-16">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="rounded-3xl border border-[#2C2621] bg-[#141413] p-8 text-white shadow-lg sm:p-10">
            <div className="grid gap-8 md:grid-cols-2 md:items-center">
              <div>
                <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-[#E6B86A]">
                  Simple &amp; Transparent Licensing
                </span>
                <h2 className="mt-3 text-2xl font-extrabold text-white sm:text-3xl">
                  Register for ₹2, unlock your unique Shop License ID.
                </h2>
                <p className="mt-2 text-sm text-stone-300">
                  Each License ID activates 1 dedicated Windows shop PC. Need to format Windows
                  later? Re-download your `.exe` free anytime with your License ID + Phone.
                </p>
              </div>
              <ul className="space-y-2.5 text-sm text-stone-200">
                {[
                  'Instant Razorpay confirmation & License ID',
                  'Hold / Park Bills, Cash Change Calculator & Keyboard F2/F8/F9',
                  'Udhaar / Advance Balance Settlement + Void Stock Restore',
                  'CSV Sample Template + Bulk Product Import',
                  '4-Digit Quick PIN Lock + Forgot Login Recovery',
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2.5 font-medium">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#EA580C]" />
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
