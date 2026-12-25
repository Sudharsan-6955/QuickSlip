import { useEffect, useState } from 'react'
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  ExternalLink,
  Eye,
  EyeOff,
  HardDrive,
  HelpCircle,
  KeyRound,
  ShieldCheck,
  Sparkles,
  Store,
  UserCheck,
  Zap,
} from 'lucide-react'
import {
  APP_VERSION,
  WEBSITE_URL,
  createShopAndAdmin,
  getLoginHints,
  getShopsSummary,
  getStorageInfo,
  loginUser,
  recoverAdminAccount,
  seedDemoWorkspace,
} from '../api/desktopApi'

export default function AuthPage({ onAuthenticated }) {
  const [shops, setShops] = useState([])
  const [hints, setHints] = useState([])
  const [storageInfo, setStorageInfo] = useState(null)
  const [mode, setMode] = useState('login')
  const [showLicenseKey, setShowLicenseKey] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [recoverResult, setRecoverResult] = useState(null)

  const [loginForm, setLoginForm] = useState({ username: '', password: '' })
  const [signupForm, setSignupForm] = useState({
    licenseKey: '',
    shopName: '',
    ownerName: '',
    phone: '',
    address: '',
    gstNumber: '',
    upiId: '',
    username: '',
    password: '',
    pin: '1234',
  })
  const [recoverForm, setRecoverForm] = useState({
    licenseKey: '',
    phone: '',
    newPassword: '',
    newPin: '',
  })

  useEffect(() => {
    getShopsSummary()
      .then((list) => {
        setShops(list)
        if (list.length === 0) setMode('signup')
      })
      .catch(() => {})
    getLoginHints().then(setHints).catch(() => {})
    getStorageInfo().then(setStorageInfo).catch(() => {})
  }, [])

  const handleLogin = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const result = await loginUser(loginForm)
      onAuthenticated(result)
    } catch (err) {
      setError(typeof err === 'string' ? err : err.message || 'Sign in failed')
    } finally {
      setLoading(false)
    }
  }

  const handleSignup = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const result = await createShopAndAdmin(signupForm)
      onAuthenticated(result)
    } catch (err) {
      setError(typeof err === 'string' ? err : err.message || 'Could not activate license')
    } finally {
      setLoading(false)
    }
  }

  const handleRecover = async (e) => {
    e.preventDefault()
    setError('')
    setRecoverResult(null)
    setLoading(true)
    try {
      const res = await recoverAdminAccount(recoverForm)
      setRecoverResult(res)
      setLoginForm((prev) => ({ ...prev, username: res.username }))
      getLoginHints().then(setHints).catch(() => {})
    } catch (err) {
      setError(typeof err === 'string' ? err : err.message || 'Recovery verification failed')
    } finally {
      setLoading(false)
    }
  }

  const handleDemo = async () => {
    setError('')
    setLoading(true)
    try {
      const result = await seedDemoWorkspace()
      onAuthenticated(result)
    } catch (err) {
      setError(typeof err === 'string' ? err : err.message || 'Could not load demo store')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] px-4 py-6 sm:flex sm:items-center sm:justify-center">
      <div className="qs-animate-page mx-auto grid w-full max-w-5xl overflow-hidden rounded-3xl border border-[#E9DFD3] bg-white shadow-2xl lg:grid-cols-12">
        {/* Executive Obsidian & Burnt Orange Left Showcase */}
        <div className="relative flex flex-col justify-between overflow-hidden bg-[#141413] p-7 text-white lg:col-span-5 lg:p-9">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#EA580C]/20 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-16 -left-16 h-56 w-56 rounded-full bg-[#B47B38]/20 blur-2xl" />

          <div className="relative">
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EA580C] text-white shadow-md">
                  <Zap className="h-5 w-5 stroke-[2.5]" />
                </span>
                <div>
                  <span className="text-lg font-extrabold tracking-tight text-white">
                    QuickSlip
                  </span>
                  <span className="ml-2 rounded-full border border-[#B47B38]/50 bg-[#B47B38]/20 px-2 py-0.5 font-mono text-[10px] font-bold text-[#E6B86A]">
                    v{APP_VERSION}
                  </span>
                </div>
              </div>
            </div>

            <h1 className="mt-7 text-3xl font-extrabold leading-tight tracking-tight text-white">
              Executive billing crafted for speed &amp; zero data loss.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-stone-300">
              Native Rust + SQLite desktop POS with 58mm/80mm/A4 printing, instant UPI QR,
              WhatsApp PDF share, and 1-PC hardware protection.
            </p>

            <div className="mt-6 space-y-2.5 text-xs">
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5">
                <HardDrive className="h-4 w-4 shrink-0 text-[#EA580C]" />
                <div>
                  <div className="font-bold text-white">Local Disk SQLite Engine</div>
                  <div className="truncate font-mono text-[10px] text-stone-400">
                    {storageInfo?.dbPath || 'AppLocalData\\com.quickslip.pos\\quickslip.db'}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5">
                <Cpu className="h-4 w-4 shrink-0 text-[#E6B86A]" />
                <div>
                  <div className="font-bold text-white">Device Hardware Lock</div>
                  <div className="font-mono text-[10px] text-stone-400">
                    PC Fingerprint: {storageInfo?.deviceId || 'Detecting...'}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
                <div>
                  <div className="font-bold text-white">Forgot Username / Password Ready</div>
                  <div className="text-[11px] text-stone-400">
                    Recover instantly using your License ID &amp; Registered Phone
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="relative mt-7 border-t border-white/10 pt-5">
            <div className="text-[11px] text-stone-400">Need a License Key for a new shop?</div>
            <div className="mt-2 flex flex-wrap gap-2">
              <a
                href={WEBSITE_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#B47B38]/60 bg-[#B47B38]/20 px-3.5 py-2 text-xs font-bold text-[#F5D293] transition hover:bg-[#B47B38]/30"
              >
                Buy License (₹2) <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <button
                type="button"
                disabled={loading}
                onClick={handleDemo}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-white/20"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#EA580C]" />
                Try Demo Store
              </button>
            </div>
          </div>
        </div>

        {/* Right Forms Area */}
        <div className="p-6 sm:p-8 lg:col-span-7">
          {/* Mode Tabs */}
          <div className="mb-6 flex flex-wrap gap-1.5 rounded-2xl border border-[#E9DFD3] bg-[#FAF7F2] p-1.5">
            <button
              type="button"
              onClick={() => {
                setMode('login')
                setError('')
              }}
              className={`flex-1 rounded-xl px-3 py-2 text-xs font-extrabold transition ${
                mode === 'login'
                  ? 'bg-[#141413] text-white shadow-xs'
                  : 'text-stone-600 hover:text-[#141413]'
              }`}
            >
              Sign In ({shops.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup')
                setError('')
              }}
              className={`flex-1 rounded-xl px-3 py-2 text-xs font-extrabold transition ${
                mode === 'signup'
                  ? 'bg-[#EA580C] text-white shadow-xs'
                  : 'text-stone-600 hover:text-[#141413]'
              }`}
            >
              Activate License
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('recover')
                setError('')
                setRecoverResult(null)
              }}
              className={`inline-flex flex-1 items-center justify-center gap-1 rounded-xl px-3 py-2 text-xs font-extrabold transition ${
                mode === 'recover'
                  ? 'bg-[#9A6B2F] text-white shadow-xs'
                  : 'text-stone-600 hover:text-[#141413]'
              }`}
            >
              <HelpCircle className="h-3.5 w-3.5" />
              Forgot Login?
            </button>
          </div>

          {error && (
            <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-700">
              {error}
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="qs-animate-page space-y-4">
              <div>
                <h2 className="text-xl font-extrabold text-[#141413]">Welcome back</h2>
                <p className="text-xs text-stone-500">
                  Pick your account below or type your username and password.
                </p>
              </div>

              {hints.length > 0 && (
                <div>
                  <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-stone-500">
                    Registered Users on This PC
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {hints.map((h) => {
                      const active = loginForm.username === h.username
                      return (
                        <button
                          key={`${h.shopName}-${h.username}`}
                          type="button"
                          onClick={() =>
                            setLoginForm((prev) => ({ ...prev, username: h.username }))
                          }
                          className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-left text-xs transition ${
                            active
                              ? 'border-[#EA580C] bg-orange-50 text-[#EA580C]'
                              : 'border-[#E5D7C6] bg-[#FAF7F2] text-[#141413] hover:border-[#9A6B2F]'
                          }`}
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          <div>
                            <div className="font-extrabold">@{h.username}</div>
                            <div className="text-[10px] opacity-75">
                              {h.shopName} • {h.role}
                            </div>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-bold text-stone-700">Username</label>
                <input
                  type="text"
                  required
                  value={loginForm.username}
                  onChange={(e) => setLoginForm({ ...loginForm, username: e.target.value })}
                  placeholder="Enter username (e.g. demo or your shop admin)"
                  className="w-full rounded-xl border border-[#E5D7C6] bg-[#FAF7F2] px-3.5 py-2.5 text-sm outline-none focus:border-[#EA580C] focus:bg-white"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-bold text-stone-700">Password</label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('recover')
                      setError('')
                    }}
                    className="text-xs font-bold text-[#EA580C] hover:underline"
                  >
                    Forgot username or password?
                  </button>
                </div>
                <input
                  type="password"
                  required
                  value={loginForm.password}
                  onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-[#E5D7C6] bg-[#FAF7F2] px-3.5 py-2.5 text-sm outline-none focus:border-[#EA580C] focus:bg-white"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#EA580C] py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#C2410C] disabled:opacity-60"
              >
                {loading ? 'Signing in...' : 'Open QuickSlip Workspace'}
                <ArrowRight className="h-4 w-4" />
              </button>

              {shops.length > 0 && (
                <div className="rounded-xl border border-[#E9DFD3] bg-[#FBF5EA] p-3 text-xs text-stone-600">
                  <span className="font-bold text-[#9A6B2F]">Local Shops:</span>{' '}
                  {shops.map((s) => s.shopName).join(', ')}
                </div>
              )}
            </form>
          )}

          {mode === 'signup' && (
            <form onSubmit={handleSignup} className="qs-animate-page space-y-3">
              <div>
                <h2 className="text-xl font-extrabold text-[#141413]">
                  Activate Shop License (1-PC Bound)
                </h2>
                <p className="text-xs text-stone-500">
                  Enter the License Key received after your ₹2 registration on QuickSlip website.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-[#9A6B2F]">
                    <KeyRound className="h-3.5 w-3.5 text-[#EA580C]" />
                    QuickSlip License Key *
                  </label>
                  <div className="relative">
                    <input
                      type={showLicenseKey ? 'text' : 'password'}
                      required
                      value={signupForm.licenseKey}
                      onChange={(e) =>
                        setSignupForm({ ...signupForm, licenseKey: e.target.value.toUpperCase() })
                      }
                      placeholder="QS-XXXX-XXXX-XXXX"
                      className="w-full rounded-xl border border-[#E5D7C6] bg-[#FBF5EA] py-2 pl-3.5 pr-10 font-mono text-sm font-bold text-[#141413] outline-none focus:border-[#EA580C] focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLicenseKey((v) => !v)}
                      className="absolute right-2.5 top-2.5 text-stone-500 hover:text-[#EA580C]"
                      aria-label={showLicenseKey ? 'Hide key' : 'Show key'}
                    >
                      {showLicenseKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-stone-700">Shop Name *</label>
                  <input
                    type="text"
                    required
                    value={signupForm.shopName}
                    onChange={(e) => setSignupForm({ ...signupForm, shopName: e.target.value })}
                    placeholder="Sri Murugan Traders"
                    className="w-full rounded-xl border border-[#E5D7C6] px-3 py-2 text-sm outline-none focus:border-[#EA580C]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-stone-700">Owner Name *</label>
                  <input
                    type="text"
                    required
                    value={signupForm.ownerName}
                    onChange={(e) => setSignupForm({ ...signupForm, ownerName: e.target.value })}
                    placeholder="Sudharsan"
                    className="w-full rounded-xl border border-[#E5D7C6] px-3 py-2 text-sm outline-none focus:border-[#EA580C]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-stone-700">
                    Registered Phone *
                  </label>
                  <input
                    type="tel"
                    required
                    value={signupForm.phone}
                    onChange={(e) => setSignupForm({ ...signupForm, phone: e.target.value })}
                    placeholder="9876543210"
                    className="w-full rounded-xl border border-[#E5D7C6] px-3 py-2 text-sm outline-none focus:border-[#EA580C]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-stone-700">
                    UPI ID (For QR Bills)
                  </label>
                  <input
                    type="text"
                    value={signupForm.upiId}
                    onChange={(e) => setSignupForm({ ...signupForm, upiId: e.target.value })}
                    placeholder="shop@okaxis"
                    className="w-full rounded-xl border border-[#E5D7C6] px-3 py-2 text-sm outline-none focus:border-[#EA580C]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-bold text-stone-700">Shop Address</label>
                  <input
                    type="text"
                    value={signupForm.address}
                    onChange={(e) => setSignupForm({ ...signupForm, address: e.target.value })}
                    placeholder="Main Road, Chennai"
                    className="w-full rounded-xl border border-[#E5D7C6] px-3 py-2 text-sm outline-none focus:border-[#EA580C]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-stone-700">
                    Admin Username *
                  </label>
                  <input
                    type="text"
                    required
                    value={signupForm.username}
                    onChange={(e) => setSignupForm({ ...signupForm, username: e.target.value })}
                    placeholder="admin_shop"
                    className="w-full rounded-xl border border-[#E5D7C6] px-3 py-2 text-sm outline-none focus:border-[#EA580C]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-stone-700">Password *</label>
                    <input
                      type="password"
                      required
                      minLength={4}
                      value={signupForm.password}
                      onChange={(e) => setSignupForm({ ...signupForm, password: e.target.value })}
                      className="w-full rounded-xl border border-[#E5D7C6] px-3 py-2 text-sm outline-none focus:border-[#EA580C]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-stone-700">Lock PIN</label>
                    <input
                      type="text"
                      maxLength={4}
                      value={signupForm.pin}
                      onChange={(e) => setSignupForm({ ...signupForm, pin: e.target.value })}
                      className="w-full rounded-xl border border-[#E5D7C6] px-3 py-2 text-sm outline-none focus:border-[#EA580C]"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#141413] py-3 text-sm font-extrabold text-white transition hover:bg-[#EA580C] disabled:opacity-60"
              >
                <Store className="h-4 w-4" />
                {loading ? 'Binding PC & Creating Disk DB...' : 'Verify License & Activate Shop'}
              </button>
            </form>
          )}

          {mode === 'recover' && (
            <form onSubmit={handleRecover} className="qs-animate-page space-y-3.5">
              <div>
                <h2 className="text-xl font-extrabold text-[#141413]">
                  Recover Forgotten Username / Password
                </h2>
                <p className="text-xs text-stone-500">
                  Verify your License Key + Registered Phone on this PC to reveal your admin
                  username and optionally set a new password &amp; PIN.
                </p>
              </div>

              {recoverResult && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
                  <div className="flex items-center gap-2 font-extrabold">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    Account Verified ({recoverResult.shopName})
                  </div>
                  <div className="mt-1">
                    Admin Username:{' '}
                    <span className="font-mono font-extrabold">@{recoverResult.username}</span>
                    {recoverResult.resetApplied && ' — Password / PIN updated!'}
                  </div>
                  <button
                    type="button"
                    onClick={() => setMode('login')}
                    className="mt-2 inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1 font-bold text-white"
                  >
                    Go to Sign In <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-stone-700">
                    Shop License Key *
                  </label>
                  <div className="relative">
                    <input
                      type={showLicenseKey ? 'text' : 'password'}
                      required
                      value={recoverForm.licenseKey}
                      onChange={(e) =>
                        setRecoverForm({ ...recoverForm, licenseKey: e.target.value.toUpperCase() })
                      }
                      placeholder="QS-XXXX-XXXX-XXXX"
                      className="w-full rounded-xl border border-[#E5D7C6] py-2 pl-3 pr-9 font-mono text-sm font-bold outline-none focus:border-[#EA580C]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLicenseKey((v) => !v)}
                      className="absolute right-2.5 top-2.5 text-stone-500 hover:text-[#EA580C]"
                      aria-label={showLicenseKey ? 'Hide key' : 'Show key'}
                    >
                      {showLicenseKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-stone-700">
                    Registered Phone Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={recoverForm.phone}
                    onChange={(e) => setRecoverForm({ ...recoverForm, phone: e.target.value })}
                    placeholder="9876543210"
                    className="w-full rounded-xl border border-[#E5D7C6] px-3 py-2 text-sm outline-none focus:border-[#EA580C]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-stone-700">
                    New Password (Optional)
                  </label>
                  <input
                    type="password"
                    minLength={4}
                    value={recoverForm.newPassword}
                    onChange={(e) =>
                      setRecoverForm({ ...recoverForm, newPassword: e.target.value })
                    }
                    placeholder="Leave blank to only reveal username"
                    className="w-full rounded-xl border border-[#E5D7C6] px-3 py-2 text-sm outline-none focus:border-[#EA580C]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-stone-700">
                    New 4-Digit PIN (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    value={recoverForm.newPin}
                    onChange={(e) => setRecoverForm({ ...recoverForm, newPin: e.target.value })}
                    placeholder="e.g. 1234"
                    className="w-full rounded-xl border border-[#E5D7C6] px-3 py-2 text-sm outline-none focus:border-[#EA580C]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#9A6B2F] py-3 text-sm font-extrabold text-white transition hover:bg-[#85581F] disabled:opacity-60"
              >
                <KeyRound className="h-4 w-4" />
                {loading ? 'Verifying...' : 'Verify & Recover Account'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
