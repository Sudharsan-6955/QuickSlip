import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  BarChart3,
  HardDrive,
  History,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Moon,
  Package,
  Receipt,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
  X,
  Zap,
} from 'lucide-react'
import {
  APP_VERSION,
  DEFAULT_PREFERENCES,
  checkForAppUpdate,
  getAppPreferences,
  getShopById,
  getStorageInfo,
  saveAppPreferences,
  verifyQuickPin,
} from './api/desktopApi'
import AuthPage from './pages/AuthPage'
import DashboardPage from './pages/DashboardPage'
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
  const [storageInfo, setStorageInfo] = useState(null)
  const [booting, setBooting] = useState(true)
  const [activeTab, setActiveTab] = useState('dashboard')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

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
        const [loadedPrefs, stInfo, rawSession] = await Promise.all([
          getAppPreferences().catch(() => DEFAULT_PREFERENCES),
          getStorageInfo().catch(() => null),
          Promise.resolve(localStorage.getItem(SESSION_KEY)),
        ])
        setPrefs({ ...DEFAULT_PREFERENCES, ...loadedPrefs })
        setStorageInfo(stInfo)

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
    setActiveTab('dashboard')
    setLocked(false)
  }

  const handleLogout = () => {
    setSession(null)
    localStorage.removeItem(SESSION_KEY)
    setMobileMenuOpen(false)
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
      <div className="flex min-h-screen items-center justify-center bg-[#FAF7F2] text-sm font-extrabold text-[#EA580C]">
        Opening QuickSlip Desktop v{APP_VERSION}...
      </div>
    )
  }

  if (!session) {
    return <AuthPage onAuthenticated={handleAuthenticated} />
  }

  const isAdmin = session.user.role === 'admin'
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, show: true },
    { id: 'billing', label: 'Billing POS', icon: Receipt, show: true },
    { id: 'products', label: 'Products', icon: Package, show: true },
    { id: 'history', label: 'Billing History', icon: History, show: isAdmin },
    { id: 'staff', label: 'Staff', icon: Users, show: isAdmin },
    { id: 'reports', label: 'Reports', icon: BarChart3, show: isAdmin },
    { id: 'settings', label: 'Settings & Backup', icon: Settings, show: isAdmin },
  ].filter((item) => item.show)

  const currentNav = navItems.find((i) => i.id === activeTab) || navItems[0]

  const switchTab = (tabId) => {
    setActiveTab(tabId)
    setMobileMenuOpen(false)
  }

  const SidebarBody = () => (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        {/* Brand */}
        <div className="flex items-center justify-between px-1 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#141413] text-[#EA580C] shadow-xs">
              <Zap className="h-5 w-5 stroke-[2.5]" />
            </div>
            <div>
              <div className="text-sm font-extrabold tracking-tight text-[#141413]">QuickSlip</div>
              <div className="text-[10px] font-bold tracking-wider text-[#9A6B2F] uppercase">
                Shop Billing
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-lg p-1 text-stone-500 hover:bg-stone-100 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Shop Card */}
        <div className="mb-5 rounded-2xl border border-[#E9DFD3] bg-[#FAF7F2] p-3">
          <div className="truncate text-xs font-extrabold text-[#141413]">
            {session.shop.shopName}
          </div>
          <div className="mt-0.5 flex items-center justify-between text-[11px] text-stone-500">
            <span className="capitalize">{session.user.role} account</span>
            <span className="font-mono text-[10px] text-[#9A6B2F]">v{APP_VERSION}</span>
          </div>
        </div>

        {/* Navigation Links */}
        <div className="px-1.5 pb-2 text-[10px] font-extrabold tracking-widest text-stone-400 uppercase">
          Workspace
        </div>
        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon
            const active = activeTab === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => switchTab(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-xs font-bold transition ${
                  active
                    ? 'bg-[#141413] text-white shadow-sm dark:bg-[#EA580C] dark:text-white'
                    : 'text-stone-600 hover:bg-[#FBF5EA] hover:text-[#141413] dark:text-stone-300 dark:hover:bg-[#24201c] dark:hover:text-white'
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${
                    active ? 'text-[#EA580C] dark:text-white' : 'text-stone-500 dark:text-stone-400'
                  }`}
                />
                <span>{item.label}</span>
              </button>
            )
          })}
        </nav>
      </div>

      {/* Sidebar Footer (License Key kept private behind Settings Admin Password) */}
      <div className="space-y-2 border-t border-[#E9DFD3] pt-3">
        <div
          className="flex items-center gap-1.5 rounded-xl bg-[#FBF5EA] px-3 py-2 text-[10px] font-bold text-[#9A6B2F]"
          title="Reveal License Key under Settings with Admin Password"
        >
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
          <span className="truncate font-mono">
            PC: {storageInfo?.pcName || session.shop.boundDeviceId || 'Protected'}
          </span>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-stone-600 transition hover:bg-rose-50 hover:text-rose-700 dark:text-stone-300 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
        >
          <LogOut className="h-4 w-4" />
          Logout
        </button>
      </div>
    </div>
  )

  return (
    <div className="flex min-h-screen bg-[#FAF7F2] text-[#141413]">
      {/* Fixed Left Sidebar (Desktop) */}
      <aside className="hidden w-60 shrink-0 border-r border-[#E9DFD3] bg-white lg:sticky lg:top-0 lg:block lg:h-screen">
        <SidebarBody />
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 border-r border-[#E9DFD3] bg-white shadow-2xl">
            <SidebarBody />
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Executive Header */}
        <header className="sticky top-0 z-30 border-b border-[#E9DFD3] bg-white/95 backdrop-blur-xs dark:border-[#2e2822] dark:bg-[#161412]/95">
          <div className="mx-auto flex max-w-[1380px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="rounded-xl border border-[#E5D7C6] p-2 text-stone-700 hover:bg-[#FBF5EA] lg:hidden"
                aria-label="Open menu"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div>
                <div className="text-[10px] font-extrabold tracking-widest text-[#9A6B2F] uppercase">
                  {isAdmin ? 'Admin Panel' : 'Cashier Desk'}
                </div>
                <div className="text-sm font-extrabold text-[#141413]">
                  {currentNav.label}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700 sm:inline-flex">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Disk SQLite Ready
              </span>

              <button
                type="button"
                onClick={toggleThemeQuick}
                className="rounded-xl border border-[#E5D7C6] bg-[#FAF7F2] p-2 text-stone-700 transition hover:bg-amber-50"
                title={prefs.theme === 'dark' ? 'Switch to Office Light Mode' : 'Switch to Obsidian Dark Mode'}
              >
                {prefs.theme === 'dark' ? (
                  <Sun className="h-4 w-4 text-amber-400" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setLocked(true)}
                className="rounded-xl border border-[#E5D7C6] bg-[#FAF7F2] p-2 text-stone-700 transition hover:bg-amber-50"
                title="Quick Lock Screen (PIN)"
              >
                <Lock className="h-4 w-4" />
              </button>

              <div className="hidden items-center gap-2 rounded-xl border border-[#E5D7C6] bg-[#FAF7F2] px-2.5 py-1 md:flex">
                <div className="text-right leading-tight">
                  <div className="text-xs font-extrabold text-[#141413]">
                    {session.user.displayName || session.user.username}
                  </div>
                  <div className="text-[10px] capitalize text-stone-500">
                    {session.user.role}
                  </div>
                </div>
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#141413] text-[11px] font-extrabold text-[#EA580C]">
                  {(session.user.displayName || session.user.username || 'U')[0].toUpperCase()}
                </span>
              </div>
            </div>
          </div>
        </header>

        {/* Auto-Updater Banner */}
        {updateInfo && (
          <div className="border-b border-orange-200 bg-orange-50 px-4 py-2 text-xs text-[#141413]">
            <div className="mx-auto flex max-w-[1380px] flex-wrap items-center justify-between gap-2 px-2">
              <div className="flex items-center gap-2 font-bold">
                <Sparkles className="h-4 w-4 text-[#EA580C]" />
                <span>
                  QuickSlip v{updateInfo.version} update is ready!
                  {updateError && <span className="ml-2 text-rose-700">({updateError})</span>}
                </span>
              </div>
              <button
                type="button"
                disabled={updatingPct !== null}
                onClick={handleInstallUpdate}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#EA580C] px-3.5 py-1.5 text-xs font-extrabold text-white transition hover:bg-[#C2410C] disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${updatingPct !== null ? 'animate-spin' : ''}`} />
                {updatingPct !== null
                  ? `Downloading ${updatingPct}%...`
                  : 'Download & Restart to Update'}
              </button>
            </div>
          </div>
        )}

        {/* Active View Canvas with Smooth Transition */}
        <main className="mx-auto w-full max-w-[1380px] flex-1 p-4 sm:p-6">
          <div key={activeTab} className="qs-animate-page">
            {activeTab === 'dashboard' && (
              <DashboardPage shop={session.shop} user={session.user} onNavigate={switchTab} />
            )}
            {activeTab === 'billing' && (
              <BillingPage shop={session.shop} user={session.user} prefs={prefs} />
            )}
            {activeTab === 'products' && <ProductsPage shop={session.shop} isAdmin={isAdmin} />}
            {activeTab === 'history' && isAdmin && <HistoryPage shop={session.shop} prefs={prefs} onNavigate={switchTab} />}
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
          </div>
        </main>

        {/* Subtle Executive Footer */}
        <footer className="border-t border-[#E9DFD3] bg-white/70 px-6 py-2.5 text-[11px] text-stone-500 dark:border-[#2e2822] dark:bg-[#161412]/80">
          <div className="mx-auto flex max-w-[1380px] flex-wrap items-center justify-between gap-2">
            <span>QuickSlip • Shop Billing System (v{APP_VERSION})</span>
            <span className="inline-flex items-center gap-1.5 text-[#9A6B2F]">
              <HardDrive className="h-3.5 w-3.5" />
              Simple billing. Smarter business.
            </span>
          </div>
        </footer>
      </div>

      {/* Quick Lock Screen Modal */}
      {locked &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
            <form
              onSubmit={handleUnlock}
              className="qs-animate-modal w-full max-w-xs rounded-2xl border border-[#E9DFD3] bg-white p-6 text-center shadow-2xl"
            >
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-50 text-[#EA580C]">
                <Lock className="h-6 w-6" />
              </div>
              <h2 className="text-base font-extrabold text-[#141413]">POS Counter Locked</h2>
              <p className="mt-1 text-xs text-stone-500">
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
                className="mt-4 w-full rounded-xl border border-[#E5D7C6] bg-[#FAF7F2] py-2.5 text-center font-mono text-lg font-bold tracking-[0.5em] text-[#141413] outline-none focus:border-[#EA580C]"
              />
              <button
                type="submit"
                className="mt-3 w-full rounded-xl bg-[#EA580C] py-2.5 text-xs font-extrabold text-white transition hover:bg-[#C2410C]"
              >
                Unlock Counter
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="mt-2 text-xs font-medium text-stone-500 hover:text-[#141413]"
              >
                Switch Account / Logout
              </button>
            </form>
          </div>,
          document.body
        )}
    </div>
  )
}
