import { Link } from 'react-router-dom'
import { Zap } from 'lucide-react'
import { APP_URL } from './Navbar'

export default function Footer() {
  return (
    <footer className="border-t border-[#E9DFD3] bg-white py-12 text-stone-600">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 md:grid-cols-3">
        <div>
          <div className="flex items-center gap-2.5 text-[#141413]">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#141413] text-[#EA580C]">
              <Zap className="h-5 w-5 stroke-[2.5]" />
            </div>
            <span className="text-lg font-extrabold tracking-tight">QuickSlip</span>
          </div>
          <p className="mt-3 max-w-xs text-xs leading-relaxed text-stone-500">
            Executive, fast, offline-first POS &amp; thermal billing desktop software built for
            retail stores, offices, pharmacies, and service counters.
          </p>
        </div>

        <div className="space-y-2 text-xs">
          <h3 className="font-bold tracking-wider text-[#9A6B2F] uppercase">Product</h3>
          <div className="flex flex-col gap-1.5">
            <Link to="/features" className="hover:text-[#EA580C]">
              Features &amp; Office Tools
            </Link>
            <Link to="/screenshots" className="hover:text-[#EA580C]">
              Interactive Preview
            </Link>
            <Link to="/download" className="hover:text-[#EA580C]">
              Register &amp; Activate (₹2 / Shop)
            </Link>
            <Link to="/contact" className="hover:text-[#EA580C]">
              Contact &amp; Support
            </Link>
          </div>
        </div>

        <div className="space-y-2 text-xs">
          <h3 className="font-bold tracking-wider text-[#9A6B2F] uppercase">1-PC License</h3>
          <p className="text-stone-500">
            Register your shop for ₹2 via Razorpay, receive a unique License ID, and activate
            QuickSlip securely on your Windows billing PC.
          </p>
          <a
            href={APP_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-block rounded-lg border border-amber-200 bg-[#FBF5EA] px-3.5 py-2 font-bold text-[#9A6B2F] transition hover:bg-amber-100"
          >
            Open QuickSlip POS →
          </a>
        </div>
      </div>

      <div className="mx-auto mt-10 max-w-7xl border-t border-[#E9DFD3] px-4 pt-6 text-center text-xs text-stone-400 sm:px-6">
        © {new Date().getFullYear()} QuickSlip POS. Executive billing with 1-PC hardware license
        protection.
      </div>
    </footer>
  )
}
