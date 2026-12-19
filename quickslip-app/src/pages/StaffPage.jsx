import { useEffect, useState } from 'react'
import { Shield, UserPlus } from 'lucide-react'
import {
  createStaffAccount,
  getStaffByShop,
  updateUserStatusOrPin,
} from '../db/quickslipDb'

export default function StaffPage({ shop }) {
  const [staffList, setStaffList] = useState([])
  const [form, setForm] = useState({ username: '', displayName: '', password: '', pin: '1234' })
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
      setNotice('Staff account created')
      setTimeout(() => setNotice(''), 2500)
      load()
    } catch (err) {
      setError(err.message || 'Unable to add staff')
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
        <h1 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
          <UserPlus className="h-5 w-5 text-emerald-600" />
          Add Cashier / Staff
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Staff can create bills, print receipts &amp; view products. Reports, Settings &amp; Backups
          stay Admin-only.
        </p>

        {error && (
          <div className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
            {error}
          </div>
        )}
        {notice && (
          <div className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700">
            {notice}
          </div>
        )}

        <form onSubmit={handleCreate} className="mt-4 space-y-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-600">Display Name</label>
            <input
              type="text"
              required
              value={form.displayName}
              onChange={(e) => setForm({ ...form, displayName: e.target.value })}
              placeholder="e.g. Arun (Counter 2)"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-600">Login Username *</label>
            <input
              type="text"
              required
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              placeholder="arun_pos"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-500"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Password *</label>
              <input
                type="password"
                required
                minLength={4}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">4-Digit Lock PIN</label>
              <input
                type="text"
                maxLength={4}
                value={form.pin}
                onChange={(e) => setForm({ ...form, pin: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-500"
              />
            </div>
          </div>
          <button
            type="submit"
            className="w-full rounded-xl bg-blue-700 py-2.5 text-sm font-bold text-white transition hover:bg-blue-800"
          >
            Create Staff Account
          </button>
        </form>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
        <h2 className="mb-4 flex items-center gap-2 text-base font-extrabold text-slate-900">
          <Shield className="h-4 w-4 text-emerald-600" />
          Shop Team ({staffList.length})
        </h2>

        <div className="space-y-2.5">
          {staffList.map((member) => (
            <div
              key={member.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3.5"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900">
                    {member.displayName || member.username}
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                      member.role === 'admin'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {member.role}
                  </span>
                </div>
                <p className="text-xs text-slate-500">@{member.username}</p>
              </div>

              {member.role !== 'admin' && (
                <button
                  type="button"
                  onClick={async () => {
                    await updateUserStatusOrPin(member.id, {
                      isActive: member.isActive === false,
                    })
                    load()
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    member.isActive === false
                      ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                      : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                  }`}
                >
                  {member.isActive === false ? 'Enable' : 'Disable'}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
