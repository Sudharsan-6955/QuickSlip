import { useEffect, useState } from 'react'
import {
  ArrowRight,
  Cpu,
  ExternalLink,
  HardDrive,
  KeyRound,
  ShieldCheck,
  Sparkles,
  Store,
  Zap,
} from 'lucide-react'
import {
  WEBSITE_URL,
  createShopAndAdmin,
  getShopsSummary,
  getStorageInfo,
  loginUser,
  seedDemoWorkspace,
} from '../api/desktopApi'

export default function AuthPage({ onAuthenticated }) {
  const [shops, setShops] = useState([])
  const [storageInfo, setStorageInfo] = useState(null)
  const [mode, setMode] = useState('login')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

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

  useEffect(() => {
    getShopsSummary()
      .then((list) => {
        setShops(list)
        if (list.length === 0) setMode('signup')
      })
      .catch(() => {})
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
      setError(typeof err === 'string' ? err : err.message || 'Login failed')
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
      setError(typeof err === 'string' ? err : err.message || 'Activation failed')
    } finally {
      setLoading(false)
    }
  }

  const handleLaunchDemo = async () => {
    setError('')
    setLoading(true)
    try {
      const result = await seedDemoWorkspace()
      onAuthenticated(result)
    } catch (err) {
      setError(typeof err === 'string' ? err : err.message || 'Demo load failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F9] text-slate-900 lg:flex-row">
      {/* Left Desktop Info Panel */}
      <div className="flex flex-1 flex-col justify-between border-b border-slate-200 bg-white p-8 lg:border-b-0 lg:border-r lg:p-12">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-700 text-white shadow-xs">
            <Zap className="h-6 w-6 stroke-[2.5]" />
          </div>
          <div>
            <span className="text-xl font-extrabold tracking-tight text-slate-900">
              QuickSlip Desktop
            </span>
            <span className="ml-2 rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700">
              Native SQLite
            </span>
          </div>
        </div>

        <div className="my-8 max-w-lg space-y-5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
            <KeyRound className="h-3.5 w-3.5" />
            1 License ID = 1 Windows PC + 1 Shop
          </span>

          <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-4xl">
            Zero-lag desktop billing with guaranteed disk storage.
          </h1>
          <p className="text-sm leading-relaxed text-slate-600">
            Built with compiled Rust + Windows SQLite (`WAL + synchronous=FULL`) and automatic
            daily disk backups. Your bills, products, and shop logos stay permanently on your hard
            drive.
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            {[
              'Real Local SQLite Disk DB',
              'Auto Daily Rolling Backups',
              'Hardware-Locked License ID',
              '80mm/58mm/A4 + UPI QR Print',
            ].map((item) => (
              <div
                key={item}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700"
              >
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                {item}
              </div>
            ))}
          </div>

          {storageInfo && (
            <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-[11px] text-slate-600">
              <div className="flex items-center gap-2 font-mono">
                <Cpu className="h-3.5 w-3.5 text-blue-700" />
                <span>
                  Device ID: <strong className="text-slate-900">{storageInfo.deviceId}</strong>
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono">
                <HardDrive className="h-3.5 w-3.5 text-emerald-600" />
                <span className="truncate" title={storageInfo.dbPath}>
                  DB: {storageInfo.dbPath}
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5 text-xs text-slate-500">
          <span>{shops.length} shop(s) stored on disk</span>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`${WEBSITE_URL}/download`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 font-bold text-blue-700 transition hover:bg-blue-100"
            >
              Buy License ID
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              onClick={handleLaunchDemo}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 font-bold text-white transition hover:bg-slate-800 disabled:opacity-60"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-400" />
              Try Demo Store
            </button>
          </div>
        </div>
      </div>

      {/* Right Auth Form */}
      <div className="flex flex-1 items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-6 flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login')
                setError('')
              }}
              className={`flex-1 rounded-lg py-2 text-xs font-bold transition sm:text-sm ${
                mode === 'login'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup')
                setError('')
              }}
              className={`flex-1 rounded-lg py-2 text-xs font-bold transition sm:text-sm ${
                mode === 'signup'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Activate License
            </button>
          </div>

          {error && (
            <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-600">
                  Username
                </label>
                <input
                  type="text"
                  required
                  value={loginForm.username}
                  onChange={(e) => setLoginForm({ ...loginForm, username: e.target.value })}
                  placeholder="e.g. demo_admin"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-600">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={loginForm.password}
                  onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                  placeholder="Enter password"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 py-3 text-sm font-bold text-white transition hover:bg-blue-800 disabled:opacity-60"
              >
                {loading ? 'Opening...' : 'Open QuickSlip POS'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          ) : (
            <form onSubmit={handleSignup} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Unique License ID (1 PC + 1 Shop) *
                </label>
                <input
                  type="text"
                  required
                  value={signupForm.licenseKey}
                  onChange={(e) =>
                    setSignupForm({ ...signupForm, licenseKey: e.target.value.toUpperCase() })
                  }
                  placeholder="QS-XXXX-XXXX-XXXX"
                  className="w-full rounded-xl border border-blue-300 bg-blue-50/40 px-3 py-2 font-mono text-sm font-bold uppercase text-blue-900 outline-none focus:border-blue-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">Shop Name *</label>
                  <input
                    type="text"
                    required
                    value={signupForm.shopName}
                    onChange={(e) => setSignupForm({ ...signupForm, shopName: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">Owner Name *</label>
                  <input
                    type="text"
                    required
                    value={signupForm.ownerName}
                    onChange={(e) => setSignupForm({ ...signupForm, ownerName: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">Phone *</label>
                  <input
                    type="tel"
                    required
                    value={signupForm.phone}
                    onChange={(e) => setSignupForm({ ...signupForm, phone: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">UPI ID</label>
                  <input
                    type="text"
                    value={signupForm.upiId}
                    onChange={(e) => setSignupForm({ ...signupForm, upiId: e.target.value })}
                    placeholder="shop@okaxis"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Shop Address *</label>
                <input
                  type="text"
                  required
                  value={signupForm.address}
                  onChange={(e) => setSignupForm({ ...signupForm, address: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">Username *</label>
                  <input
                    type="text"
                    required
                    value={signupForm.username}
                    onChange={(e) => setSignupForm({ ...signupForm, username: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">Password *</label>
                  <input
                    type="password"
                    required
                    minLength={4}
                    value={signupForm.password}
                    onChange={(e) => setSignupForm({ ...signupForm, password: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">4-Digit PIN</label>
                  <input
                    type="text"
                    maxLength={4}
                    value={signupForm.pin}
                    onChange={(e) => setSignupForm({ ...signupForm, pin: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 py-3 text-sm font-bold text-white transition hover:bg-blue-800 disabled:opacity-60"
              >
                <Store className="h-4 w-4" />
                {loading ? 'Binding PC & Activating...' : 'Bind PC & Activate Shop'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
