import { useState } from 'react'
import { Mail, Phone, MapPin, MessageCircle, Send, ChevronDown } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { http } from '../lib/api'
import { whatsappLink } from '../lib/utils'
import { FadeIn, GlassCard, SectionHeader } from '../components/Glass'

export default function Contact() {
  const { site, toast } = useApp()
  const s = site?.settings
  const [form, setForm] = useState({ name: '', email: '', phone: '', subject: '', message: '', booking_reference: '' })
  const [sending, setSending] = useState(false)
  const [openFaq, setOpenFaq] = useState<number | null>(0)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSending(true)
    try {
      const res = await http.post<{ message: string }>('/contact', form)
      toast(res.message, 'success')
      setForm({ name: '', email: '', phone: '', subject: '', message: '', booking_reference: '' })
    } catch (err: any) { toast(err.message, 'error') }
    finally { setSending(false) }
  }

  return (
    <main>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <SectionHeader eyebrow="Contact & Concierge" title="We are here, whenever you need us."
          subtitle="Questions about a residence, a special request, or an existing booking? Reach our team directly or send a note below." />

        <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="space-y-4">
            <GlassCard className="p-7">
              <p className="eyebrow">Direct Channels</p>
              <div className="mt-6 space-y-5">
                <a href={`tel:${(s?.support_phone || '').replace(/\s/g, '')}`} className="flex items-start gap-4 transition hover:opacity-80">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-burgundy-50 text-burgundy-700"><Phone className="h-5 w-5" /></div>
                  <div><p className="text-xs uppercase tracking-wider text-charcoal-soft">Call us · 24/7</p><p className="mt-1 font-semibold text-charcoal">{s?.support_phone}</p></div>
                </a>
                <a href={`mailto:${s?.support_email}`} className="flex items-start gap-4 transition hover:opacity-80">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gold-100 text-gold-600"><Mail className="h-5 w-5" /></div>
                  <div><p className="text-xs uppercase tracking-wider text-charcoal-soft">Email support</p><p className="mt-1 font-semibold text-charcoal">{s?.support_email}</p></div>
                </a>
                <a href={whatsappLink(s?.whatsapp_phone || '', 'Hello Topayinks Luxury Apartments, I would like to make an enquiry.')}
                  target="_blank" rel="noopener noreferrer" className="flex items-start gap-4 transition hover:opacity-80">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700"><svg viewBox="0 0 32 32" className="h-5 w-5 fill-current" aria-hidden="true"><path d="M16.02 5.32c-5.87 0-10.64 4.77-10.64 10.64 0 1.87.49 3.7 1.43 5.31L5.3 26.68l5.56-1.46a10.6 10.6 0 005.16 1.32h.01c5.86 0 10.63-4.77 10.63-10.64 0-2.84-1.1-5.52-3.12-7.53a10.56 10.56 0 00-7.52-3.05zm0 19.43c-1.62 0-3.2-.43-4.59-1.25l-.33-.2-3.3.87.88-3.22-.21-.34a8.82 8.82 0 01-1.36-4.65c0-4.89 3.98-8.87 8.88-8.87 2.37 0 4.6.92 6.28 2.6a8.8 8.8 0 012.6 6.28c0 4.89-3.98 8.88-8.85 8.88zm4.87-6.64c-.27-.13-1.58-.78-1.83-.87-.25-.09-.43-.13-.61.13-.18.27-.7.87-.86 1.05-.16.18-.31.2-.58.07-.27-.13-1.13-.42-2.15-1.33-.79-.71-1.33-1.58-1.49-1.85-.15-.27-.02-.41.12-.54.12-.12.27-.31.4-.47.13-.16.18-.27.27-.45.09-.18.04-.34-.02-.47-.07-.13-.61-1.47-.84-2.02-.22-.53-.45-.46-.61-.46h-.52c-.18 0-.47.07-.72.34-.25.27-.95.93-.95 2.27s.97 2.63 1.11 2.81c.13.18 1.91 2.92 4.63 4.09.65.28 1.15.45 1.55.57.65.21 1.24.18 1.71.11.52-.08 1.58-.65 1.8-1.28.22-.63.22-1.16.16-1.28-.07-.11-.25-.18-.52-.31z"/></svg></div>
                  <div><p className="text-xs uppercase tracking-wider text-charcoal-soft">WhatsApp concierge</p><p className="mt-1 font-semibold text-charcoal">Chat with our team</p></div>
                </a>
                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/80 text-burgundy-700"><MapPin className="h-5 w-5" /></div>
                  <div><p className="text-xs uppercase tracking-wider text-charcoal-soft">Location</p><p className="mt-1 font-semibold text-charcoal">{s?.address}</p><p className="text-xs text-charcoal-muted">{s?.city}</p></div>
                </div>
              </div>
              <a href={whatsappLink(s?.whatsapp_phone || '', 'Hello Topayinks, I need assistance with a booking.')}
                target="_blank" rel="noopener noreferrer" className="btn btn-gold mt-7 w-full">
                <svg viewBox="0 0 32 32" className="h-4 w-4 fill-current" aria-hidden="true"><path d="M16.02 5.32c-5.87 0-10.64 4.77-10.64 10.64 0 1.87.49 3.7 1.43 5.31L5.3 26.68l5.56-1.46a10.6 10.6 0 005.16 1.32h.01c5.86 0 10.63-4.77 10.63-10.64 0-2.84-1.1-5.52-3.12-7.53a10.56 10.56 0 00-7.52-3.05zm0 19.43c-1.62 0-3.2-.43-4.59-1.25l-.33-.2-3.3.87.88-3.22-.21-.34a8.82 8.82 0 01-1.36-4.65c0-4.89 3.98-8.87 8.88-8.87 2.37 0 4.6.92 6.28 2.6a8.8 8.8 0 012.6 6.28c0 4.89-3.98 8.88-8.85 8.88zm4.87-6.64c-.27-.13-1.58-.78-1.83-.87-.25-.09-.43-.13-.61.13-.18.27-.7.87-.86 1.05-.16.18-.31.2-.58.07-.27-.13-1.13-.42-2.15-1.33-.79-.71-1.33-1.58-1.49-1.85-.15-.27-.02-.41.12-.54.12-.12.27-.31.4-.47.13-.16.18-.27.27-.45.09-.18.04-.34-.02-.47-.07-.13-.61-1.47-.84-2.02-.22-.53-.45-.46-.61-.46h-.52c-.18 0-.47.07-.72.34-.25.27-.95.93-.95 2.27s.97 2.63 1.11 2.81c.13.18 1.91 2.92 4.63 4.09.65.28 1.15.45 1.55.57.65.21 1.24.18 1.71.11.52-.08 1.58-.65 1.8-1.28.22-.63.22-1.16.16-1.28-.07-.11-.25-.18-.52-.31z"/></svg> Message on WhatsApp
              </a>
            </GlassCard>
            <GlassCard className="overflow-hidden p-3">
              <iframe title="Topayinks location" src={s?.map_embed_url} loading="lazy"
                className="h-60 w-full rounded-2xl border-0" referrerPolicy="no-referrer-when-downgrade" />
            </GlassCard>
          </div>

          <GlassCard strong className="p-7 sm:p-9">
            <p className="eyebrow">Send a Message</p>
            <h2 className="mt-2 font-display text-3xl font-semibold text-charcoal">How can we help?</h2>
            <form onSubmit={submit} className="mt-6 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div><label className="field-label">Full name</label><input required minLength={2} placeholder="Your full name" className="field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
                <div><label className="field-label">Email address</label><input type="email" required placeholder="you@example.com" className="field" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
                <div><label className="field-label">Phone (optional)</label><input placeholder="+234 801 234 5678" className="field" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
                <div><label className="field-label">Booking reference (optional)</label><input className="field" placeholder="TPY-…" value={form.booking_reference} onChange={(e) => setForm({ ...form, booking_reference: e.target.value })} /></div>
              </div>
              <div><label className="field-label">Subject</label><input required minLength={2} placeholder="How can we help?" className="field" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></div>
              <div><label className="field-label">Message</label><textarea required minLength={5} rows={5} placeholder="Tell us about your enquiry…" className="field" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} /></div>
              <button disabled={sending} className="btn btn-primary !px-8">
                <Send className="h-4 w-4" /> {sending ? 'Sending…' : 'Send Inquiry'}
              </button>
            </form>
          </GlassCard>
        </div>
      </section>

      <section id="faq" className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <SectionHeader center eyebrow="Help Centre" title="Frequently asked questions." />
        <div className="space-y-3">
          {(site?.content.faqs || []).map((f, i) => (
            <FadeIn key={f.q} delay={i * 0.03}>
              <GlassCard className="overflow-hidden">
                <button onClick={() => setOpenFaq(openFaq === i ? null : i)} className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left">
                  <span className="text-sm font-semibold text-charcoal">{f.q}</span>
                  <ChevronDown className={`h-4 w-4 shrink-0 text-gold-600 transition-transform ${openFaq === i ? 'rotate-180' : ''}`} />
                </button>
                {openFaq === i && <p className="border-t border-white/70 px-6 py-5 text-sm leading-relaxed text-charcoal-muted">{f.a}</p>}
              </GlassCard>
            </FadeIn>
          ))}
        </div>
      </section>
    </main>
  )
}
