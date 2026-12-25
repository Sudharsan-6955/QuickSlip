import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowDownToLine, Menu, X, Zap } from 'lucide-react'

const navLinks = [
  { name: 'Features', path: '/features' },
  { name: 'Preview', path: '/screenshots' },
  { name: 'Buy & Download .exe', path: '/download' },
  { name: 'Contact', path: '/contact' },
]

export const APP_URL = import.meta.env.VITE_APP_URL || 'http://localhost:1420'
export const API_URL = import.meta.env.VITE_API_URL || 'https://quickslip-api.quickslip-in.workers.dev'

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const location = useLocation()

  return (
    <header className="sticky top-0 z-50 border-b border-[#E9DFD3] bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <Link to="/" onClick={() => setOpen(false)} className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#141413] text-[#EA580C] shadow-xs">
            <Zap className="h-5 w-5 stroke-[2.5]" />
          </div>
          <div>
            <span className="text-lg font-extrabold tracking-tight text-[#141413]">QuickSlip</span>
            <span className="ml-2 rounded-md border border-amber-200 bg-[#FBF5EA] px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#9A6B2F] uppercase">
              Windows POS
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {navLinks.map((link) => {
            const active = location.pathname === link.path
            return (
              <Link
                key={link.path}
                to={link.path}
                className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                  active
                    ? 'bg-[#141413] text-white'
                    : 'text-stone-600 hover:bg-[#FBF5EA] hover:text-[#141413]'
                }`}
              >
                {link.name}
              </Link>
            )
          })}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          <Link
            to="/download"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#EA580C] px-4 py-2 text-sm font-extrabold text-white shadow-xs transition hover:bg-[#C2410C]"
          >
            <ArrowDownToLine className="h-4 w-4" />
            Download .exe (₹2)
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="rounded-xl p-2 text-stone-600 hover:bg-[#FBF5EA] md:hidden"
          aria-label="Toggle Menu"
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-[#E9DFD3] bg-white px-4 py-4 md:hidden">
          <div className="flex flex-col gap-2">
            {navLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                onClick={() => setOpen(false)}
                className={`rounded-xl px-3.5 py-2.5 text-sm font-semibold ${
                  location.pathname === link.path
                    ? 'bg-[#141413] text-white'
                    : 'text-stone-600 hover:bg-[#FBF5EA]'
                }`}
              >
                {link.name}
              </Link>
            ))}
            <Link
              to="/download"
              onClick={() => setOpen(false)}
              className="mt-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#EA580C] py-3 text-sm font-extrabold text-white"
            >
              <ArrowDownToLine className="h-4 w-4" />
              Buy License &amp; Download .exe (₹2)
            </Link>
          </div>
        </div>
      )}
    </header>
  )
}
