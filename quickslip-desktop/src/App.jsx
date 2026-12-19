import { useEffect, useState } from 'react'
import {
  BarChart3,
  HardDrive,
  History,
  KeyRound,
  Lock,
  LogOut,
  Moon,
  Package,
  Receipt,
  RefreshCw,
  Settings,
  Sparkles,
  Sun,
  Users,
  Zap,
} from 'lucide-react'
import {
  DEFAULT_PREFERENCES,
  checkForAppUpdate,
  getAppPreferences,
  getShopById,
  saveAppPreferences,
  verifyQuickPin,
} from './api/desktopApi'
import AuthPage from './pages/AuthPage'
import BillingPage from './pages/BillingPage'
import ProductsPage from './pages/ProductsPage'
import HistoryPage from './pages/HistoryPage'
import ReportsPage from './pages/ReportsPage'
import StaffPage from './pages/StaffPage'
import SettingsBackupPage from './pages/SettingsBackupPage'

const SESSION_KEY = 'quickslip_desktop_session_v1'

export default function App() {
  const [session, setSession] = useState(null)
  const [prefs, setPrefs] = useState(DEFAULT_PREFERENCES)
  const [booting, setBooting] = useState(true)
  const [activeTab, setActiveTab] = useState('billing')

  const [locked, setLocked] = useState(false)
  const [pinInput, setPinInput] = useState('')
  const [pinError, setPinError] = useState('')

  const [updateInfo, setUpdateInfo] = useState(null)
  const [updatingPct, setUpdatingPct] = useState(null)
  const [updateError, setUpdateError] = useState('')

  useEffect(() => {
    document.documentElement.classList.toggle('dark', prefs.theme === 'dark')
  }, [prefs.theme])

  useEffect(() => {
    const restore = async () => {
      try {
        const [loadedPrefs, rawSession] = await Promise.all([
          getAppPreferences().catch(() => DEFAULT_PREFERENCES),
          Promise.resolve(localStorage.getItem(SESSION_KEY)),
        ])
        setPrefs({ ...DEFAULT_PREFERENCES, ...loadedPrefs })

        if (rawSession) {
          const parsed = JSON.parse(rawSession)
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

    const timer = setTimeout(() => {
      checkForAppUpdate()
        .then((res) => {
          if (res?.available) setUpdateInfo(res)
        })
        .catch(() => {})
    }, 2000)
    return () => clearTimeout(timer)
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

  const handlePrefsUpdated = async (nextPrefs) => {
    const saved = await saveAppPreferences(nextPrefs)
    setPrefs(saved)
    return saved
  }

  const toggleThemeQuick = async () => {
    const nextTheme = prefs.theme === 'dark' ? 'light' : 'dark'
    await handlePrefsUpdated({ ...prefs, theme: nextTheme })
  }

  const handleInstallUpdate = async () => {
    if (!updateInfo?.downloadAndRestart) return
    setUpdateError('')
    setUpdatingPct(0)
    try {
      await updateInfo.downloadAndRestart((pct) => setUpdatingPct(pct))
    } catch (err) {
      setUpdatingPct(null)
      setUpdateError(typeof err === 'string' ? err : err.message || 'Update failed')
    }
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
        Opening QuickSlip Desktop...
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
                <span className="hidden items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 font-mono text-[10px] font-bold text-blue-700 sm:inline-flex">
                  <KeyRound className="h-3 w-3" />
                  {session.shop.licenseKey}
                </span>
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
            <span className="hidden items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-700 md:inline-flex">
              <HardDrive className="h-3.5 w-3.5" />
              Disk SQLite
            </span>

            <button
              type="button"
              onClick={toggleThemeQuick}
              className="rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              title={prefs.theme === 'dark' ? 'Switch to Office Light Mode' : 'Switch to Dark Mode'}
            >
              {prefs.theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>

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

      {updateInfo && (
        <div className="border-b border-blue-200 bg-blue-50 px-4 py-2 text-xs text-blue-950">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold">
              <Sparkles className="h-4 w-4 text-blue-700" />
              <span>
                QuickSlip v{updateInfo.version} update is ready!
                {updateError && <span className="ml-2 text-rose-700">({updateError})</span>}
              </span>
            </div>
            <button
              type="button"
              disabled={updatingPct !== null}
              onClick={handleInstallUpdate}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-extrabold text-white transition hover:bg-blue-800 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${updatingPct !== null ? 'animate-spin' : ''}`} />
              {updatingPct !== null ? `Downloading ${updatingPct}%...` : 'Download & Restart to Update'}
            </button>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-7xl p-4 sm:p-5">
        {activeTab === 'billing' && (
          <BillingPage shop={session.shop} user={session.user} prefs={prefs} />
        )}
        {activeTab === 'products' && <ProductsPage shop={session.shop} isAdmin={isAdmin} />}
        {activeTab === 'history' && isAdmin && <HistoryPage shop={session.shop} prefs={prefs} />}
        {activeTab === 'reports' && isAdmin && <ReportsPage shop={session.shop} />}
        {activeTab === 'staff' && isAdmin && <StaffPage shop={session.shop} />}
        {activeTab === 'settings' && isAdmin && (
          <SettingsBackupPage
            shop={session.shop}
            prefs={prefs}
            updateInfo={updateInfo}
            onCheckUpdate={async () => {
              const res = await checkForAppUpdate()
              if (res?.available) setUpdateInfo(res)
              return res
            }}
            onInstallUpdate={handleInstallUpdate}
            updatingPct={updatingPct}
            onPrefsUpdated={handlePrefsUpdated}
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
