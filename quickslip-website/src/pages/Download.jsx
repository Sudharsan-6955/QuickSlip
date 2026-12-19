import { useState } from 'react'
import {
  Check,
  CheckCircle2,
  Copy,
  Download as DownloadIcon,
  HardDrive,
  KeyRound,
  Laptop,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react'
import { API_URL } from '../components/Navbar'

const loadRazorpayScript = () =>
  new Promise((resolve) => {
    if (window.Razorpay) return resolve(true)
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.onload = () => resolve(true)
    script.onerror = () => resolve(false)
    document.body.appendChild(script)
  })

export default function Download() {
  const [tab, setTab] = useState('new') // 'new' | 'redownload'
  const [form, setForm] = useState({
    ownerName: '',
    shopName: '',
    email: '',
    phone: '',
  })
  const [reForm, setReForm] = useState({
    licenseKey: '',
    phone: '',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [confirmed, setConfirmed] = useState(null)
  const [copied, setCopied] = useState(false)

  const handleRegisterAndPay = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const orderResp = await fetch(`${API_URL}/api/payment/create-order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const orderData = await orderResp.json()
      if (!orderResp.ok || !orderData.success) {
        throw new Error(orderData.message || 'Unable to start registration order.')
      }

      if (orderData.sandboxMode) {
        const verifyResp = await fetch(`${API_URL}/api/payment/verify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            razorpay_order_id: orderData.orderId,
            sandboxMode: true,
            registration: form,
          }),
        })
        const verifyData = await verifyResp.json()
        if (!verifyResp.ok || !verifyData.success) {
          throw new Error(verifyData.message || 'Verification failed.')
        }
        setConfirmed({
          ...verifyData.registration,
          downloadUrl: verifyData.downloadUrl,
          isSandbox: true,
        })
        setLoading(false)
        return
      }

      const loaded = await loadRazorpayScript()
      if (!loaded) {
        throw new Error('Failed to load Razorpay Checkout. Please check your internet connection.')
      }

      const rzp = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency,
        name: 'QuickSlip Desktop POS',
        description: `1-Device License & Windows Setup (${form.shopName})`,
        order_id: orderData.orderId,
        prefill: {
          name: form.ownerName,
          email: form.email,
          contact: form.phone,
        },
        theme: { color: '#1D4ED8' },
        handler: async (paymentResponse) => {
          try {
            const verifyResp = await fetch(`${API_URL}/api/payment/verify`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                ...paymentResponse,
                registration: form,
              }),
            })
            const verifyData = await verifyResp.json()
            if (!verifyResp.ok || !verifyData.success) {
              throw new Error(verifyData.message || 'Payment verification failed.')
            }
            setConfirmed({
              ...verifyData.registration,
              downloadUrl: verifyData.downloadUrl,
            })
          } catch (err) {
            setError(err.message || 'Payment succeeded but verification failed.')
          } finally {
            setLoading(false)
          }
        },
        modal: {
          ondismiss: () => setLoading(false),
        },
      })
      rzp.open()
    } catch (err) {
      setError(
        err.message ||
          'Cannot connect to QuickSlip License Server. Please check your internet connection.'
      )
      setLoading(false)
    }
  }

  const handleRedownload = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const resp = await fetch(`${API_URL}/api/license/redownload`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reForm),
      })
      const data = await resp.json()
      if (!resp.ok || !data.success) {
        throw new Error(data.message || 'Unable to verify license for re-download.')
      }
      setConfirmed({
        ...data.registration,
        downloadUrl: data.downloadUrl,
      })
    } catch (err) {
      setError(err.message || 'Verification failed.')
    } finally {
      setLoading(false)
    }
  }

  const copyLicense = () => {
    if (!confirmed?.licenseKey) return
    navigator.clipboard.writeText(confirmed.licenseKey)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const exeDownloadHref = confirmed?.downloadUrl ? `${API_URL}${confirmed.downloadUrl}` : '#'

  return (
    <div className="bg-[#F4F6F9] py-14 text-slate-900">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 lg:col-span-7">
            {!confirmed ? (
              <>
                <div className="mb-5 flex rounded-xl bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setTab('new')
                      setError('')
                    }}
                    className={`flex-1 rounded-lg py-2.5 text-xs font-bold transition sm:text-sm ${
                      tab === 'new'
                        ? 'bg-white text-blue-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    New Shop (Pay ₹2)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTab('redownload')
                      setError('')
                    }}
                    className={`flex-1 rounded-lg py-2.5 text-xs font-bold transition sm:text-sm ${
                      tab === 'redownload'
                        ? 'bg-white text-blue-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Already Paid? Re-Download (₹0)
                  </button>
                </div>

                {error && (
                  <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
                    {error}
                  </div>
                )}

                {tab === 'new' ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                      <div>
                        <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
                          Windows 10 / 11 Desktop Installer (~4.2 MB)
                        </span>
                        <h1 className="mt-2 text-2xl font-extrabold text-slate-900">
                          Register, Pay &amp; Download QuickSlip (.exe)
                        </h1>
                      </div>
                      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-right">
                        <div className="text-[10px] font-bold uppercase text-emerald-700">
                          1-PC License
                        </div>
                        <div className="text-xl font-extrabold text-emerald-700">₹2</div>
                      </div>
                    </div>

                    <form onSubmit={handleRegisterAndPay} className="mt-5 space-y-4">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-xs font-bold text-slate-700">
                            Owner Full Name *
                          </label>
                          <input
                            type="text"
                            required
                            value={form.ownerName}
                            onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                            placeholder="e.g. Karthik Raja"
                            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-bold text-slate-700">
                            Shop / Business Name *
                          </label>
                          <input
                            type="text"
                            required
                            value={form.shopName}
                            onChange={(e) => setForm({ ...form, shopName: e.target.value })}
                            placeholder="e.g. Kaveri Traders"
                            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                          />
                        </div>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-xs font-bold text-slate-700">
                            Email Address *
                          </label>
                          <input
                            type="email"
                            required
                            value={form.email}
                            onChange={(e) => setForm({ ...form, email: e.target.value })}
                            placeholder="owner@shop.com"
                            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-bold text-slate-700">
                            Mobile / WhatsApp *
                          </label>
                          <input
                            type="tel"
                            required
                            value={form.phone}
                            onChange={(e) => setForm({ ...form, phone: e.target.value })}
                            placeholder="9876543210"
                            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                          />
                        </div>
                      </div>

                      <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                        <strong>1-Device &amp; 1-Shop License:</strong> After paying ₹2 via
                        Razorpay, you get 1 unique License ID &amp; `QuickSlip-Setup.exe`. That
                        License ID locks permanently to <strong>1 Windows PC &amp; 1 Shop</strong>.
                      </div>

                      <button
                        type="submit"
                        disabled={loading}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-800 disabled:opacity-60"
                      >
                        <KeyRound className="h-4 w-4" />
                        {loading ? 'Processing Razorpay...' : 'Pay ₹2 & Unlock .exe Download'}
                      </button>
                    </form>
                  </>
                ) : (
                  <>
                    <div className="border-b border-slate-100 pb-4">
                      <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                        Free Re-Download for Existing License Holders
                      </span>
                      <h1 className="mt-2 text-2xl font-extrabold text-slate-900">
                        Re-Download QuickSlip (.exe)
                      </h1>
                      <p className="mt-1 text-xs text-slate-600">
                        Reformatted your PC or updating manually? Enter your existing License ID &amp;
                        registered phone number to get a fresh download link at ₹0.
                      </p>
                    </div>

                    <form onSubmit={handleRedownload} className="mt-5 space-y-4">
                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-700">
                          Your Existing License ID *
                        </label>
                        <input
                          type="text"
                          required
                          value={reForm.licenseKey}
                          onChange={(e) =>
                            setReForm({ ...reForm, licenseKey: e.target.value.toUpperCase() })
                          }
                          placeholder="QS-XXXX-XXXX-XXXX"
                          className="w-full rounded-xl border border-blue-300 bg-blue-50/40 px-3.5 py-2.5 font-mono text-sm font-bold uppercase text-blue-900 outline-none focus:border-blue-600"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-700">
                          Registered Mobile Number *
                        </label>
                        <input
                          type="tel"
                          required
                          value={reForm.phone}
                          onChange={(e) => setReForm({ ...reForm, phone: e.target.value })}
                          placeholder="9876543210"
                          className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                        />
                      </div>

                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
                        Note: Re-downloading is ₹0, and your License ID continues to remain locked
                        to your original activated Windows PC &amp; shop.
                      </div>

                      <button
                        type="submit"
                        disabled={loading}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
                      >
                        <RotateCcw className="h-4 w-4" />
                        {loading ? 'Verifying License...' : 'Verify & Unlock Free Re-Download'}
                      </button>
                    </form>
                  </>
                )}
              </>
            ) : (
              <div className="space-y-5">
                <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                  <CheckCircle2 className="h-8 w-8 shrink-0 text-emerald-600" />
                  <div>
                    <h2 className="text-lg font-extrabold text-emerald-900">
                      {confirmed.isRedownload
                        ? 'License Verified — Re-Download Ready!'
                        : 'Payment Confirmed & Download Ready!'}
                    </h2>
                    <p className="text-xs text-emerald-700">
                      {confirmed.isRedownload
                        ? '₹0 Re-Download unlocked for existing license'
                        : `₹${confirmed.amountInr || 2} verified • ${
                            confirmed.isSandbox
                              ? 'Local Test Sandbox'
                              : 'Razorpay Payment Captured'
                          }`}
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-5">
                  <div className="text-xs font-bold uppercase tracking-wider text-blue-700">
                    Your Unique QuickSlip License ID (1 PC + 1 Shop Only)
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-white px-4 py-3">
                    <span className="font-mono text-xl font-extrabold text-slate-900">
                      {confirmed.licenseKey}
                    </span>
                    <button
                      type="button"
                      onClick={copyLicense}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-200"
                    >
                      {copied ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {copied ? 'Copied' : 'Copy ID'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs">
                  <div>
                    <span className="text-slate-500">Shop Name:</span>
                    <div className="font-bold text-slate-900">{confirmed.shopName}</div>
                  </div>
                  <div>
                    <span className="text-slate-500">Owner:</span>
                    <div className="font-bold text-slate-900">{confirmed.ownerName}</div>
                  </div>
                  <div>
                    <span className="text-slate-500">Payment ID:</span>
                    <div className="font-mono font-bold text-slate-900">
                      {confirmed.razorpayPaymentId}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-500">License Scope:</span>
                    <div className="font-bold text-emerald-700">1 Windows Device • 1 Shop</div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  <a
                    href={exeDownloadHref}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-blue-800"
                  >
                    <DownloadIcon className="h-4 w-4" />
                    Download QuickSlip-Setup.exe
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmed(null)
                      setForm({ ownerName: '', shopName: '', email: '', phone: '' })
                      setReForm({ licenseKey: '', phone: '' })
                    }}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    Back
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex items-center gap-2 text-blue-700">
                <Laptop className="h-5 w-5" />
                <h2 className="text-base font-extrabold text-slate-900">
                  3-Step Desktop Setup
                </h2>
              </div>
              <ol className="mt-3 list-decimal space-y-2 pl-4 text-xs leading-relaxed text-slate-600">
                <li>Register &amp; pay ₹2 to receive your unique License ID and `.exe` link.</li>
                <li>Install `QuickSlip-Setup.exe` (~4.2 MB) on your Windows billing PC.</li>
                <li>Paste your License ID once to bind your PC and start 100% offline billing!</li>
              </ol>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex items-center gap-2 text-emerald-700">
                <HardDrive className="h-5 w-5" />
                <h2 className="text-base font-extrabold text-slate-900">
                  Zero Data Loss Disk Storage
                </h2>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                Bills, products, and logos save to a real local SQLite database (`WAL +
                synchronous=FULL`) with 14-day automatic daily backups — clearing browser cache
                never affects your shop data.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex items-center gap-2 text-slate-900">
                <ShieldCheck className="h-5 w-5 text-blue-700" />
                <h2 className="text-base font-extrabold">1 User ID = 1 Device Lock</h2>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                Your License ID binds directly to your Windows PC&apos;s hardware Machine ID inside
                the compiled application. Sharing the installer or database to a second PC requires
                purchasing a new license.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
