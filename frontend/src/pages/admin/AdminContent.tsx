import { useEffect, useState } from 'react'
import { Save, Plus, Trash2, Check } from 'lucide-react'
import { http, invalidateSiteContent } from '../../lib/api'
import { useApp } from '../../context/AppContext'
import { GlassCard, LoadingState } from '../../components/Glass'
import GlassSelect from '../../components/GlassSelect'

export default function AdminContent() {
  const { site, refreshSite, toast } = useApp()
  const [content, setContent] = useState<any>(null)
  const [settings, setSettings] = useState<any>(null)
  const [saving, setSaving] = useState('')
  const [newTestimonial, setNewTestimonial] = useState({ name: '', rating: 5, apartment: '', comment: '' })
  const [newPolicy, setNewPolicy] = useState({ title: '', description: '', code: '', discount_percent: 10 })

  useEffect(() => {
    if (!site) return
    setContent(JSON.parse(JSON.stringify(site.content)))
    setSettings({
      support_phone: site.settings.support_phone, whatsapp_phone: site.settings.whatsapp_phone,
      support_email: site.settings.support_email, address: site.settings.address,
      city: site.settings.city, map_embed_url: site.settings.map_embed_url,
      payment_mode: site.settings.payment_mode, deposit_percent: site.settings.deposit_percent,
      hold_minutes: site.settings.hold_minutes, check_in_time: site.settings.check_in_time,
      check_out_time: site.settings.check_out_time,
    })
  }, [site?.content, site?.settings])

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving('settings')
    try {
      await http.patch('/admin/settings', settings)
      invalidateSiteContent(); await refreshSite()
      toast('Site settings updated.', 'success')
    } catch (err: any) { toast(err.message, 'error') }
    finally { setSaving('') }
  }

  const saveContent = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving('content')
    try {
      await http.patch('/admin/content', content)
      invalidateSiteContent(); await refreshSite()
      toast('Website content updated.', 'success')
    } catch (err: any) { toast(err.message, 'error') }
    finally { setSaving('') }
  }

  const addTestimonial = async () => {
    try {
      const updated = { ...content, testimonials: [...content.testimonials, {
        ...newTestimonial, date: new Date().toISOString().slice(0, 10),
      }] }
      await http.patch('/admin/content', { testimonials: updated.testimonials })
      setContent(updated); invalidateSiteContent(); await refreshSite()
      setNewTestimonial({ name: '', rating: 5, apartment: '', comment: '' })
      toast('Testimonial published.', 'success')
    } catch (e: any) { toast(e.message, 'error') }
  }

  const removeTestimonial = async (idx: number) => {
    const list = content.testimonials.filter((_: any, i: number) => i !== idx)
    await http.patch('/admin/content', { testimonials: list })
    setContent({ ...content, testimonials: list }); invalidateSiteContent(); await refreshSite()
  }

  const addOffer = async () => {
    try {
      const item = { id: `offer-${Date.now()}`, tag: 'Special Offer', active: true,
        image: '/images/room-two-d.jpg', ...newPolicy }
      await http.patch('/admin/content', { offers: [...content.offers, item] })
      setContent({ ...content, offers: [...content.offers, item] })
      invalidateSiteContent(); await refreshSite()
      setNewPolicy({ title: '', description: '', code: '', discount_percent: 10 })
      toast('Offer published.', 'success')
    } catch (e: any) { toast(e.message, 'error') }
  }

  if (!content || !settings) return <LoadingState text="Loading content management…" />

  return (
    <div className="space-y-8">
      <div><p className="eyebrow">CMS</p><h2 className="mt-1 font-display text-3xl font-medium text-charcoal">Content & Settings</h2></div>

      <form onSubmit={saveSettings}>
        <GlassCard className="p-7">
          <p className="eyebrow">Operations & Payments</p>
          <h3 className="mt-1 font-display text-2xl font-semibold text-charcoal">Business settings</h3>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div><label className="field-label">Payment mode</label>
              <GlassSelect value={settings.payment_mode} onChange={(v) => setSettings({ ...settings, payment_mode: v })} options={[
                { value: 'full', label: 'Full payment at checkout' },
                { value: 'deposit', label: 'Deposit now, balance before check-in' },
              ]} />
            </div>
            <div><label className="field-label">Deposit percentage</label>
              <input type="number" min={10} max={90} className="field" value={settings.deposit_percent}
                onChange={(e) => setSettings({ ...settings, deposit_percent: Number(e.target.value) })} />
            </div>
            <div><label className="field-label">Checkout hold (minutes)</label>
              <input type="number" min={5} max={240} className="field" value={settings.hold_minutes}
                onChange={(e) => setSettings({ ...settings, hold_minutes: Number(e.target.value) })} />
            </div>
            <div><label className="field-label">Support phone</label><input className="field" value={settings.support_phone} onChange={(e) => setSettings({ ...settings, support_phone: e.target.value })} /></div>
            <div><label className="field-label">WhatsApp number (digits only)</label><input className="field" value={settings.whatsapp_phone} onChange={(e) => setSettings({ ...settings, whatsapp_phone: e.target.value })} /></div>
            <div><label className="field-label">Support email</label><input type="email" className="field" value={settings.support_email} onChange={(e) => setSettings({ ...settings, support_email: e.target.value })} /></div>
            <div className="sm:col-span-2"><label className="field-label">Property address</label><input className="field" value={settings.address} onChange={(e) => setSettings({ ...settings, address: e.target.value })} /></div>
            <div><label className="field-label">City</label><input className="field" value={settings.city} onChange={(e) => setSettings({ ...settings, city: e.target.value })} /></div>
            <div className="sm:col-span-2 lg:col-span-3"><label className="field-label">Map embed URL</label><input className="field" value={settings.map_embed_url} onChange={(e) => setSettings({ ...settings, map_embed_url: e.target.value })} /></div>
          </div>
          <button disabled={saving === 'settings'} className="btn btn-primary mt-6 !text-xs"><Save className="h-4 w-4" /> {saving === 'settings' ? 'Saving…' : 'Save Settings'}</button>
        </GlassCard>
      </form>

      <form onSubmit={saveContent}>
        <GlassCard className="p-7">
          <p className="eyebrow">Homepage</p>
          <h3 className="mt-1 font-display text-2xl font-semibold text-charcoal">Banners & copy</h3>
          <div className="mt-6 space-y-4">
            <div><label className="field-label">Hero headline</label><input className="field" value={content.hero.title} onChange={(e) => setContent({ ...content, hero: { ...content.hero, title: e.target.value } })} /></div>
            <div><label className="field-label">Hero description</label><textarea rows={3} className="field" value={content.hero.subtitle} onChange={(e) => setContent({ ...content, hero: { ...content.hero, subtitle: e.target.value } })} /></div>
            <div><label className="field-label">Hero image URL</label><input className="field" value={content.hero.image} onChange={(e) => setContent({ ...content, hero: { ...content.hero, image: e.target.value } })} /></div>
            <div><label className="field-label">About title</label><input className="field" value={content.about.title} onChange={(e) => setContent({ ...content, about: { ...content.about, title: e.target.value } })} /></div>
            <div><label className="field-label">About description</label><textarea rows={4} className="field" value={content.about.body} onChange={(e) => setContent({ ...content, about: { ...content.about, body: e.target.value } })} /></div>
            <div><label className="field-label">Experience title</label><input className="field" value={content.experience.title} onChange={(e) => setContent({ ...content, experience: { ...content.experience, title: e.target.value } })} /></div>
            <div><label className="field-label">Experience description</label><textarea rows={3} className="field" value={content.experience.body} onChange={(e) => setContent({ ...content, experience: { ...content.experience, body: e.target.value } })} /></div>
            <div className="grid gap-4 sm:grid-cols-3">
              {['booking', 'privacy', 'terms'].map((k) => (
                <div key={k}><label className="field-label">{k.charAt(0).toUpperCase() + k.slice(1)} policy</label>
                  <textarea rows={6} className="field !text-xs" value={content.policies[k] || ''}
                    onChange={(e) => setContent({ ...content, policies: { ...content.policies, [k]: e.target.value } })} /></div>
              ))}
            </div>
          </div>
          <button disabled={saving === 'content'} className="btn btn-primary mt-6 !text-xs"><Save className="h-4 w-4" /> {saving === 'content' ? 'Saving…' : 'Save Content'}</button>
        </GlassCard>
      </form>

      <div className="grid gap-6 lg:grid-cols-2">
        <GlassCard className="p-7">
          <p className="eyebrow">Testimonials</p>
          <h3 className="mt-1 font-display text-2xl font-semibold text-charcoal">Guest Reviews</h3>
          <div className="mt-5 space-y-3">
            {content.testimonials.map((t: any, i: number) => (
              <div key={i} className="flex items-start justify-between gap-3 rounded-2xl bg-white/60 p-4 text-xs">
                <div><p className="font-semibold text-charcoal">{t.name} · {'★'.repeat(t.rating)}</p>
                  <p className="mt-1 text-charcoal-muted">{t.comment}</p></div>
                <button onClick={() => removeTestimonial(i)} className="rounded-lg p-1 text-burgundy-700 hover:bg-burgundy-50"><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
          <div className="mt-5 space-y-3 rounded-2xl border border-white/80 bg-white/40 p-4">
            <input className="field" placeholder="Guest name" value={newTestimonial.name} onChange={(e) => setNewTestimonial({ ...newTestimonial, name: e.target.value })} />
            <input className="field" placeholder="Residence (e.g. Paris)" value={newTestimonial.apartment} onChange={(e) => setNewTestimonial({ ...newTestimonial, apartment: e.target.value })} />
            <textarea className="field" rows={2} placeholder="Review" value={newTestimonial.comment} onChange={(e) => setNewTestimonial({ ...newTestimonial, comment: e.target.value })} />
            <button onClick={addTestimonial} disabled={!newTestimonial.name || !newTestimonial.comment} className="btn btn-outline w-full !py-2.5 !text-xs"><Plus className="h-3.5 w-3.5" /> Publish Testimonial</button>
          </div>
        </GlassCard>

        <GlassCard className="p-7">
          <p className="eyebrow">Special Offers</p>
          <h3 className="mt-1 font-display text-2xl font-semibold text-charcoal">Promotions</h3>
          <div className="mt-5 space-y-3">
            {content.offers.map((o: any) => (
              <div key={o.id} className="rounded-2xl bg-white/60 p-4 text-xs">
                <p className="font-semibold text-charcoal">{o.title} <span className="ml-2 rounded bg-gold-100 px-2 py-0.5 font-mono text-burgundy-700">{o.code}</span></p>
                <p className="mt-1 text-charcoal-muted">{o.description}</p>
              </div>
            ))}
          </div>
          <div className="mt-5 space-y-3 rounded-2xl border border-white/80 bg-white/40 p-4">
            <input className="field" placeholder="Offer title" value={newPolicy.title} onChange={(e) => setNewPolicy({ ...newPolicy, title: e.target.value })} />
            <input className="field" placeholder="Promo code" value={newPolicy.code} onChange={(e) => setNewPolicy({ ...newPolicy, code: e.target.value })} />
            <textarea className="field" rows={2} placeholder="Description" value={newPolicy.description} onChange={(e) => setNewPolicy({ ...newPolicy, description: e.target.value })} />
            <button onClick={addOffer} disabled={!newPolicy.title || !newPolicy.code} className="btn btn-outline w-full !py-2.5 !text-xs"><Check className="h-3.5 w-3.5" /> Publish Offer</button>
          </div>
        </GlassCard>
      </div>
    </div>
  )
}
