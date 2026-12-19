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
    <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <Link to="/" onClick={() => setOpen(false)} className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-700 text-white shadow-xs">
            <Zap className="h-5 w-5 stroke-[2.5]" />
          </div>
          <div>
            <span className="text-lg font-extrabold tracking-tight text-slate-900">QuickSlip</span>
            <span className="ml-2 rounded-md bg-blue-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-700">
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
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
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
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-sm font-bold text-white shadow-xs transition hover:bg-blue-800"
          >
            <ArrowDownToLine className="h-4 w-4" />
            Download .exe (₹2)
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 md:hidden"
          aria-label="Toggle Menu"
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
          <div className="flex flex-col gap-2">
            {navLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                onClick={() => setOpen(false)}
                className={`rounded-xl px-3.5 py-2.5 text-sm font-semibold ${
                  location.pathname === link.path
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {link.name}
              </Link>
            ))}
            <Link
              to="/download"
              onClick={() => setOpen(false)}
              className="mt-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-700 py-3 text-sm font-bold text-white"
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
