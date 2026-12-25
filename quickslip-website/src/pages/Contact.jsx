import { useState } from 'react'
import { CheckCircle2, Mail, MessageSquare } from 'lucide-react'

export default function Contact() {
  const [form, setForm] = useState({ name: '', shop: '', phone: '', message: '' })
  const [sent, setSent] = useState(false)

  const handleSubmit = (e) => {
    e.preventDefault()
    setSent(true)
  }

  return (
    <div className="bg-[#FAF7F2] py-16 text-[#141413]">
      <div className="mx-auto grid max-w-5xl gap-8 px-4 sm:px-6 md:grid-cols-2">
        <div className="space-y-4">
          <span className="rounded-full border border-amber-200 bg-[#FBF5EA] px-3 py-1 text-xs font-bold text-[#9A6B2F]">
            QuickSlip Support
          </span>
          <h1 className="text-3xl font-extrabold text-[#141413]">
            Need multi-shop licenses or thermal printer setup help?
          </h1>
          <p className="text-sm leading-relaxed text-stone-600">
            Contact us for branch onboarding, 80mm thermal printer configuration, or bulk CSV
            catalogue imports.
          </p>

          <div className="space-y-3 pt-4 text-xs text-stone-600">
            <div className="flex items-center gap-3 rounded-xl border border-[#E9DFD3] bg-white p-4 shadow-xs">
              <Mail className="h-5 w-5 text-[#EA580C]" />
              <div>
                <div className="font-bold text-[#141413]">Email</div>
                <div>support@quickslip.app</div>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-xl border border-[#E9DFD3] bg-white p-4 shadow-xs">
              <MessageSquare className="h-5 w-5 text-emerald-600" />
              <div>
                <div className="font-bold text-[#141413]">WhatsApp Support</div>
                <div>Update with your own business WhatsApp number</div>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E9DFD3] bg-white p-6 shadow-xs">
          {sent ? (
            <div className="py-12 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
              <h2 className="mt-3 text-lg font-extrabold text-[#141413]">Inquiry Saved!</h2>
              <p className="mt-1 text-xs text-stone-600">
                Thanks {form.name}! Connect this form to Web3Forms / Formspree (free tier) when
                going live.
              </p>
              <button
                type="button"
                onClick={() => setSent(false)}
                className="mt-5 rounded-xl bg-[#EA580C] px-5 py-2 text-xs font-extrabold text-white"
              >
                Send Another
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-700">Your Name *</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-xl border border-[#E5D7C6] px-3.5 py-2.5 text-sm outline-none focus:border-[#EA580C]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-700">Shop Name</label>
                <input
                  type="text"
                  value={form.shop}
                  onChange={(e) => setForm({ ...form, shop: e.target.value })}
                  className="w-full rounded-xl border border-[#E5D7C6] px-3.5 py-2.5 text-sm outline-none focus:border-[#EA580C]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-700">
                  Phone / Email *
                </label>
                <input
                  type="text"
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full rounded-xl border border-[#E5D7C6] px-3.5 py-2.5 text-sm outline-none focus:border-[#EA580C]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-700">Message *</label>
                <textarea
                  rows={3}
                  required
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  className="w-full rounded-xl border border-[#E5D7C6] px-3.5 py-2.5 text-sm outline-none focus:border-[#EA580C]"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-[#141413] py-3 text-sm font-extrabold text-white transition hover:bg-[#EA580C]"
              >
                Send Message
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
