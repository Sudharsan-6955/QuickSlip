import { useEffect, useState } from 'react'
import {
  BarChart3,
  DownloadCloud,
  History,
  KeyRound,
  Lock,
  LogOut,
  Package,
  Receipt,
  Settings,
  Users,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react'
import { getShopById, verifyQuickPin } from './db/quickslipDb'
import AuthPage from './pages/AuthPage'
import BillingPage from './pages/BillingPage'
import ProductsPage from './pages/ProductsPage'
import HistoryPage from './pages/HistoryPage'
import ReportsPage from './pages/ReportsPage'
import StaffPage from './pages/StaffPage'
import SettingsBackupPage from './pages/SettingsBackupPage'

const SESSION_KEY = 'quickslip_session_v1'

export default function App() {
  const [session, setSession] = useState(null)
  const [booting, setBooting] = useState(true)
  const [activeTab, setActiveTab] = useState('billing')
  const [isOnline, setIsOnline] = useState(navigator.onLine)
  const [installPrompt, setInstallPrompt] = useState(null)

  const [locked, setLocked] = useState(false)
  const [pinInput, setPinInput] = useState('')
  const [pinError, setPinError] = useState('')

  useEffect(() => {
    const restore = async () => {
      try {
        const raw = localStorage.getItem(SESSION_KEY)
        if (raw) {
          const parsed = JSON.parse(raw)
          if (parsed?.shop?.id && parsed?.user?.id) {
            const latestShop = await getShopById(parsed.shop.id)
            if (latestShop) {
              setSession({ shop: latestShop, user: parsed.user })
            }
          }
        }
      } catch {
        localStorage.removeItem(SESSION_KEY)
      } finally {
        setBooting(false)
      }
    }
    restore()

    const onOnline = () => setIsOnline(true)
    const onOffline = () => setIsOnline(false)
    const onBeforeInstall = (e) => {
      e.preventDefault()
      setInstallPrompt(e)
    }

    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
    }
  }, [])

  const handleAuthenticated = ({ shop, user }) => {
    const next = { shop, user }
    setSession(next)
    localStorage.setItem(SESSION_KEY, JSON.stringify(next))
    setActiveTab('billing')
    setLocked(false)
  }

  const handleLogout = () => {
    setSession(null)
    localStorage.removeItem(SESSION_KEY)
  }

  const handleInstallPwa = async () => {
    if (!installPrompt) return
    installPrompt.prompt()
    await installPrompt.userChoice
    setInstallPrompt(null)
  }

  const handleUnlock = async (e) => {
    e.preventDefault()
    setPinError('')
    const ok = await verifyQuickPin(session.user.id, pinInput)
    if (ok) {
      setLocked(false)
      setPinInput('')
    } else {
      setPinError('Incorrect PIN (default is 1234 if unchanged)')
    }
  }

  if (booting) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F6F9] text-sm font-bold text-blue-700">
        Loading QuickSlip POS...
      </div>
    )
  }

  if (!session) {
    return <AuthPage onAuthenticated={handleAuthenticated} />
  }

  const isAdmin = session.user.role === 'admin'
  const navItems = [
    { id: 'billing', label: 'Billing', icon: Receipt, show: true },
    { id: 'products', label: 'Products', icon: Package, show: true },
    { id: 'history', label: 'Bills & Dues', icon: History, show: isAdmin },
    { id: 'reports', label: 'Reports', icon: BarChart3, show: isAdmin },
    { id: 'staff', label: 'Staff', icon: Users, show: isAdmin },
    { id: 'settings', label: 'Settings & Backup', icon: Settings, show: isAdmin },
  ].filter((item) => item.show)

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-slate-900">
      {/* Crisp Clean Office Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-700 text-white">
              <Zap className="h-5 w-5 stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-extrabold tracking-tight text-slate-900">
                  QuickSlip
                </span>
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                  {session.shop.shopName}
                </span>
                {session.shop.licenseKey && (
                  <span className="hidden items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 font-mono text-[10px] font-bold text-blue-700 sm:inline-flex">
                    <KeyRound className="h-3 w-3" />
                    {session.shop.licenseKey}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                {session.user.displayName || session.user.username} ({session.user.role})
              </p>
            </div>
          </div>

          <nav className="flex flex-wrap items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon
              const active = activeTab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    active
                      ? 'bg-blue-700 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              )
            })}
          </nav>

          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold ${
                isOnline
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-amber-200 bg-amber-50 text-amber-800'
              }`}
              title="QuickSlip works 100% offline"
            >
              {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              {isOnline ? 'Online' : 'Offline Ready'}
            </span>

            {installPrompt && (
              <button
                type="button"
                onClick={handleInstallPwa}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white transition hover:bg-emerald-700"
              >
                <DownloadCloud className="h-3.5 w-3.5" />
                Install App
              </button>
            )}

            <button
              type="button"
              onClick={() => setLocked(true)}
              className="rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              title="Quick Lock Screen"
            >
              <Lock className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
              title="Sign Out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl p-4 sm:p-5">
        {activeTab === 'billing' && <BillingPage shop={session.shop} user={session.user} />}
        {activeTab === 'products' && <ProductsPage shop={session.shop} isAdmin={isAdmin} />}
        {activeTab === 'history' && isAdmin && <HistoryPage shop={session.shop} />}
        {activeTab === 'reports' && isAdmin && <ReportsPage shop={session.shop} />}
        {activeTab === 'staff' && isAdmin && <StaffPage shop={session.shop} />}
        {activeTab === 'settings' && isAdmin && (
          <SettingsBackupPage
            shop={session.shop}
            onShopUpdated={(updatedShop) => {
              const next = { ...session, shop: updatedShop }
              setSession(next)
              localStorage.setItem(SESSION_KEY, JSON.stringify(next))
            }}
          />
        )}
      </main>

      {locked && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleUnlock}
            className="w-full max-w-xs rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-2xl"
          >
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-700">
              <Lock className="h-6 w-6" />
            </div>
            <h2 className="text-base font-extrabold text-slate-900">POS Counter Locked</h2>
            <p className="mt-1 text-xs text-slate-500">
              Enter 4-digit PIN for @{session.user.username}
            </p>
            {pinError && (
              <p className="mt-2 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700">
                {pinError}
              </p>
            )}
            <input
              type="password"
              maxLength={4}
              autoFocus
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="••••"
              className="mt-4 w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 text-center font-mono text-lg font-bold tracking-[0.5em] text-slate-900 outline-none focus:border-blue-600"
            />
            <button
              type="submit"
              className="mt-3 w-full rounded-xl bg-blue-700 py-2.5 text-xs font-bold text-white hover:bg-blue-800"
            >
              Unlock Counter
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-2 text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              Switch Account / Logout
            </button>
          </form>
        </div>
      )}
    </div>
  )
}
