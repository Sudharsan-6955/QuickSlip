import { Link } from 'react-router-dom'
import { Zap } from 'lucide-react'
import { APP_URL } from './Navbar'

export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white py-12 text-slate-600">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 md:grid-cols-3">
        <div>
          <div className="flex items-center gap-2.5 text-slate-900">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-700 text-white">
              <Zap className="h-5 w-5 stroke-[2.5]" />
            </div>
            <span className="text-lg font-extrabold tracking-tight">QuickSlip</span>
          </div>
          <p className="mt-3 max-w-xs text-xs leading-relaxed text-slate-500">
            Clean, fast, offline-first POS &amp; thermal billing software built for offices, retail
            stores, pharmacies, and supermarkets.
          </p>
        </div>

        <div className="space-y-2 text-xs">
          <h3 className="font-bold uppercase tracking-wider text-slate-900">Product</h3>
          <div className="flex flex-col gap-1.5">
            <Link to="/features" className="hover:text-blue-700">
              Features &amp; Office Tools
            </Link>
            <Link to="/screenshots" className="hover:text-blue-700">
              Interactive Preview
            </Link>
            <Link to="/download" className="hover:text-blue-700">
              Register &amp; Activate (₹2 / Shop)
            </Link>
            <Link to="/contact" className="hover:text-blue-700">
              Contact &amp; Support
            </Link>
          </div>
        </div>

        <div className="space-y-2 text-xs">
          <h3 className="font-bold uppercase tracking-wider text-slate-900">1-Shop License</h3>
          <p className="text-slate-500">
            Register your shop for ₹2 via Razorpay, receive a unique License ID, and activate
            QuickSlip on your shop counter.
          </p>
          <a
            href={APP_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-block rounded-lg bg-blue-50 px-3.5 py-2 font-bold text-blue-700 transition hover:bg-blue-100"
          >
            Open QuickSlip POS →
          </a>
        </div>
      </div>

      <div className="mx-auto mt-10 max-w-7xl border-t border-slate-200 px-4 pt-6 text-center text-xs text-slate-400 sm:px-6">
        © {new Date().getFullYear()} QuickSlip POS. Clean office billing with 1-shop license
        protection.
      </div>
    </footer>
  )
}
