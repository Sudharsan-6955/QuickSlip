import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { CheckCircle2, KeyRound, Shield, Sparkles, UserPlus, Users } from 'lucide-react'
import {
  createStaffAccount,
  getStaffByShop,
  resetStaffCredentials,
  toggleStaffActive,
} from '../api/desktopApi'

export default function StaffPage({ shop }) {
  const [staffList, setStaffList] = useState([])
  const [form, setForm] = useState({ username: '', displayName: '', password: '', pin: '1234' })
  const [showCreate, setShowCreate] = useState(false)
  const [resetTarget, setResetTarget] = useState(null)
  const [resetForm, setResetForm] = useState({ newPassword: '', newPin: '' })
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = async () => {
    const list = await getStaffByShop(shop.id)
    setStaffList(list)
  }

  useEffect(() => {
    load()
  }, [shop.id])

  const handleCreate = async (e) => {
    e.preventDefault()
    setError('')
    try {
      await createStaffAccount(shop.id, form)
      setForm({ username: '', displayName: '', password: '', pin: '1234' })
      setShowCreate(false)
      setNotice('Staff account created successfully')
      setTimeout(() => setNotice(''), 2500)
      load()
    } catch (err) {
      setError(typeof err === 'string' ? err : err.message || 'Unable to add staff')
    }
  }

  const handleResetCreds = async (e) => {
    e.preventDefault()
    if (!resetTarget) return
    setError('')
    try {
      await resetStaffCredentials(resetTarget.id, resetForm.newPassword, resetForm.newPin)
      setNotice(`Updated password / PIN for @${resetTarget.username}`)
      setResetTarget(null)
      setResetForm({ newPassword: '', newPin: '' })
      setTimeout(() => setNotice(''), 3000)
    } catch (err) {
      setError(typeof err === 'string' ? err : err.message || 'Unable to reset credentials')
    }
  }

  return (
    <div className="space-y-5">
      {/* Reference-style Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-[#FBF5EA] px-3 py-1 text-[11px] font-bold text-[#9A6B2F]">
            <Sparkles className="h-3.5 w-3.5 text-[#EA580C]" />
            Your Shop Team
          </span>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#141413]">
            Manage Your Staff
          </h1>
          <p className="text-xs text-stone-500">
            Create staff accounts, control counter access, and reset forgotten passwords anytime.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#141413] px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#EA580C]"
        >
          <UserPlus className="h-4 w-4" />
          Create Staff
        </button>
      </div>

      {/* 3 Reference KPI Cards */}
      <div className="qs-stagger-1 grid gap-4 md:grid-cols-3">
        <div className="flex items-center justify-between rounded-2xl border border-[#E9DFD3] bg-white p-5 shadow-xs">
          <div>
            <div className="text-[11px] font-bold tracking-wider text-stone-500 uppercase">
              Staff Accounts
            </div>
            <div className="mt-1 text-2xl font-extrabold text-[#141413] tabular-nums">
              {staffList.length}
            </div>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FBF5EA] text-[#9A6B2F]">
            <Users className="h-5 w-5" />
          </span>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-[#E9DFD3] bg-white p-5 shadow-xs">
          <div>
            <div className="text-[11px] font-bold tracking-wider text-stone-500 uppercase">
              Access Control
            </div>
            <div className="mt-1 text-lg font-extrabold text-[#141413]">Secure Role Isolation</div>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <Shield className="h-5 w-5" />
          </span>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-[#2C2621] bg-[#141413] p-5 text-white shadow-xs">
          <div>
            <div className="text-[11px] font-bold tracking-wider text-[#D4A359] uppercase">
              Team Workflow
            </div>
            <div className="mt-1 text-lg font-extrabold text-white">Ready for Billing</div>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-[#EA580C]">
            <CheckCircle2 className="h-5 w-5" />
          </span>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700">
          {error}
        </div>
      )}

      {/* Staff List or Empty State */}
      <div className="qs-stagger-2 rounded-2xl border border-[#E9DFD3] bg-white p-5 shadow-xs">
        <div className="mb-4 flex items-center justify-between border-b border-[#F1E8DC] pb-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-extrabold text-[#141413]">Staff Accounts</h2>
              <span className="rounded-full bg-[#FBF5EA] px-2 py-0.5 text-xs font-bold text-[#9A6B2F]">
                {staffList.length}
              </span>
            </div>
            <p className="text-xs text-stone-500">
              Team members who can access shop billing counters. Reports &amp; Backups stay Admin-only.
            </p>
          </div>
        </div>

        {staffList.length === 0 ? (
          <div className="py-10 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FBF5EA] text-[#9A6B2F]">
              <Users className="h-6 w-6" />
            </div>
            <h3 className="text-base font-extrabold text-[#141413]">No staff accounts yet</h3>
            <p className="mt-1 text-xs text-stone-500">
              Create a staff account so your team can help manage counter billing.
            </p>
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#EA580C] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#C2410C]"
            >
              <UserPlus className="h-4 w-4" />
              Create First Staff
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#F1E8DC]">
            {staffList.map((member) => {
              const isOwner = member.role === 'admin'
              const enabled = Boolean(member.isActive)
              return (
                <div
                  key={member.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-[#141413]">
                        {member.displayName || member.username}
                      </span>
                      <span className="rounded-md bg-[#FBF5EA] px-2 py-0.5 font-mono text-[11px] font-bold text-[#9A6B2F]">
                        @{member.username}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-stone-500 capitalize">
                      Role: {member.role} • Created {member.createdAt?.slice(0, 10) || 'Locally'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setResetTarget(member)
                        setResetForm({ newPassword: '', newPin: '' })
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#E5D7C6] bg-[#FAF7F2] px-3 py-1.5 text-xs font-bold text-[#9A6B2F] transition hover:bg-amber-50"
                    >
                      <KeyRound className="h-3.5 w-3.5 text-[#EA580C]" />
                      Reset Password / PIN
                    </button>
                    {isOwner ? (
                      <span className="rounded-xl border border-[#E5D7C6] bg-[#FAF7F2] px-3 py-1.5 text-xs font-bold text-stone-500">
                        Owner Protected
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={async () => {
                          setError('')
                          try {
                            await toggleStaffActive(member.id, !enabled)
                            setNotice(
                              `${member.displayName || member.username} ${
                                enabled ? 'disabled' : 'enabled'
                              }`
                            )
                            setTimeout(() => setNotice(''), 2200)
                            load()
                          } catch (err) {
                            setError(typeof err === 'string' ? err : err.message || 'Action failed')
                          }
                        }}
                        className={`rounded-xl px-3.5 py-1.5 text-xs font-extrabold transition ${
                          enabled
                            ? 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                            : 'bg-emerald-600 text-white hover:bg-emerald-700'
                        }`}
                      >
                        {enabled ? 'Disable' : 'Enable'}
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Create Staff Modal */}
      {showCreate &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleCreate}
            className="qs-animate-modal w-full max-w-md space-y-3 rounded-2xl border border-[#E9DFD3] bg-white p-5 shadow-2xl"
          >
            <h2 className="flex items-center gap-2 text-base font-extrabold text-[#141413]">
              <UserPlus className="h-5 w-5 text-[#EA580C]" />
              Add Cashier / Staff Account
            </h2>
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-600">Display Name *</label>
              <input
                type="text"
                required
                value={form.displayName}
                onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                placeholder="e.g. Arun (Counter 2)"
                className="w-full rounded-xl border border-[#E5D7C6] px-3 py-2 text-sm outline-none focus:border-[#EA580C]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-600">Login Username *</label>
              <input
                type="text"
                required
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                placeholder="arun_pos"
                className="w-full rounded-xl border border-[#E5D7C6] px-3 py-2 text-sm outline-none focus:border-[#EA580C]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-600">Password *</label>
                <input
                  type="password"
                  required
                  minLength={4}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="w-full rounded-xl border border-[#E5D7C6] px-3 py-2 text-sm outline-none focus:border-[#EA580C]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-600">4-Digit PIN</label>
                <input
                  type="text"
                  maxLength={4}
                  value={form.pin}
                  onChange={(e) => setForm({ ...form, pin: e.target.value })}
                  className="w-full rounded-xl border border-[#E5D7C6] px-3 py-2 text-sm outline-none focus:border-[#EA580C]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-xl border border-[#E5D7C6] px-4 py-2 text-xs font-bold text-stone-600 hover:bg-[#FAF7F2]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#EA580C] px-5 py-2 text-xs font-extrabold text-white hover:bg-[#C2410C]"
              >
                Create Staff Account
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}

      {/* Reset Staff Password/PIN Modal */}
      {resetTarget &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleResetCreds}
            className="qs-animate-modal w-full max-w-sm space-y-3 rounded-2xl border border-[#E9DFD3] bg-white p-5 shadow-2xl"
          >
            <h2 className="flex items-center gap-2 text-base font-extrabold text-[#141413]">
              <KeyRound className="h-5 w-5 text-[#EA580C]" />
              Reset Credentials for @{resetTarget.username}
            </h2>
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-600">New Password *</label>
              <input
                type="password"
                required
                minLength={4}
                value={resetForm.newPassword}
                onChange={(e) => setResetForm({ ...resetForm, newPassword: e.target.value })}
                placeholder="At least 4 characters"
                className="w-full rounded-xl border border-[#E5D7C6] px-3 py-2 text-sm outline-none focus:border-[#EA580C]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-600">
                New 4-Digit PIN (Optional)
              </label>
              <input
                type="text"
                maxLength={4}
                value={resetForm.newPin}
                onChange={(e) => setResetForm({ ...resetForm, newPin: e.target.value })}
                placeholder="Keep blank to preserve existing PIN"
                className="w-full rounded-xl border border-[#E5D7C6] px-3 py-2 text-sm outline-none focus:border-[#EA580C]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="rounded-xl border border-[#E5D7C6] px-4 py-2 text-xs font-bold text-stone-600 hover:bg-[#FAF7F2]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#141413] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#EA580C]"
              >
                Save New Login
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}
    </div>
  )
}
