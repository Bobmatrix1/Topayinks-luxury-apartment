import { useEffect, useState } from 'react'
import { Plus, Pencil, Trash2, Upload, X, Check } from 'lucide-react'
import { http } from '../../lib/api'
import type { Apartment } from '../../lib/types'
import { AMENITY_LABELS, naira } from '../../lib/utils'
import { GlassCard, LoadingState, StatusBadge } from '../../components/Glass'
import { GlassConfirm } from '../../components/GlassModal'
import GlassSelect from '../../components/GlassSelect'

const EMPTY: Partial<Apartment> = {
  name: '', designation: '', category: 'one_bedroom', floor_label: '', bedrooms: 1, bathrooms: 1,
  max_guests: 2, base_price: 120000, weekend_price: 138000, amenities: ['wifi', 'kitchen', 'air_conditioning', 'smart_tv', 'security'],
  description: '', highlights: [], images: [], house_rules: ['Check-in from 14:00, check-out by 11:00', 'No smoking indoors'],
  check_in_time: '14:00', check_out_time: '11:00', active: true, popularity: 50,
}

export default function AdminApartments() {
  const [items, setItems] = useState<Apartment[]>([])
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState<Apartment | null>(null)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState<Partial<Apartment>>(EMPTY)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [message, setMessage] = useState('')
  const [pendingRemove, setPendingRemove] = useState<{ apt: Apartment; hard: boolean } | null>(null)

  const load = async () => {
    setLoading(true)
    try { setItems((await http.get<{ items: Apartment[] }>('/admin/apartments')).items) }
    finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  const openEdit = (apt: Apartment) => { setEditing(apt); setCreating(false); setForm({ ...apt }); setMessage('') }
  const openCreate = () => { setEditing(null); setCreating(true); setForm({ ...EMPTY, designation: '' }); setMessage('') }
  const close = () => { setEditing(null); setCreating(false); setMessage('') }

  const uploadImages = async (files: FileList | null) => {
    if (!files?.length) return
    setUploading(true)
    try {
      const urls: string[] = []
      for (const file of Array.from(files)) {
        const fd = new FormData(); fd.append('file', file)
        const res = await http.post<{ url: string }>('/admin/upload', fd)
        urls.push(res.url)
      }
      setForm((f) => ({ ...f, images: [...(f.images || []), ...urls] }))
      setMessage(`${urls.length} image${urls.length > 1 ? 's' : ''} uploaded.`)
    } catch (e: any) { setMessage(e.message) }
    finally { setUploading(false) }
  }

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setMessage('')
    try {
      const payload = { ...form, designation: form.designation || form.name, location: form.location || form.floor_label }
      if (editing) {
        await http.put(`/admin/apartments/${editing.id}`, payload)
        setMessage('Residence updated successfully.')
      } else {
        const res = await http.post<Apartment>('/admin/apartments', payload)
        setMessage(`Residence “${res.name}” created.`)
      }
      await load()
      close()
    } catch (err: any) { setMessage(err.message || 'Could not save residence') }
    finally { setSaving(false) }
  }

  const toggle = async (apt: Apartment) => {
    await http.put(`/admin/apartments/${apt.id}`, { ...apt, active: !apt.active })
    await load()
  }
  const remove = async (apt: Apartment, hard = false) => {
    await http.delete(`/admin/apartments/${apt.id}${hard ? '?hard=true' : ''}`)
    await load()
  }
  const toggleAmenity = (a: string) => setForm((f) => ({
    ...f, amenities: (f.amenities || []).includes(a)
      ? (f.amenities || []).filter((x) => x !== a) : [...(f.amenities || []), a],
  }))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="eyebrow">Inventory</p><h2 className="mt-1 font-display text-3xl font-medium text-charcoal">Apartment Management</h2></div>
        <button onClick={openCreate} className="btn btn-primary !text-xs"><Plus className="h-4 w-4" /> Add Apartment</button>
      </div>

      {loading ? <LoadingState /> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((apt) => (
            <GlassCard key={apt.id} className="overflow-hidden p-3">
              <div className="relative overflow-hidden rounded-2xl">
                <img src={apt.images?.[0] || '/images/room-one-a.jpg'} alt={apt.name} className="aspect-[16/10] w-full object-cover" />
                <span className="badge absolute left-3 top-3 border border-white/50 bg-white/90 text-burgundy-700">
                  {apt.bedrooms === 1 ? '1 Bedroom' : '2 Bedrooms'}
                </span>
              </div>
              <div className="p-3">
                <div className="flex items-start justify-between gap-2">
                  <div><h3 className="font-display text-2xl font-semibold text-charcoal">{apt.name}</h3>
                    <p className="text-[11px] text-charcoal-muted">{apt.floor_label}</p></div>
                  <StatusBadge status={apt.active ? 'confirmed' : 'cancelled'} />
                </div>
                <p className="mt-3 text-sm font-semibold text-burgundy-700">{naira(apt.base_price)} <span className="text-[11px] font-normal text-charcoal-muted">/ night</span></p>
                {apt.weekend_price && <p className="text-[11px] text-charcoal-muted">Weekend: {naira(apt.weekend_price)}</p>}
                <div className="mt-4 flex flex-wrap gap-2">
                  <button onClick={() => openEdit(apt)} className="btn btn-glass !px-3 !py-2 !text-[11px]"><Pencil className="h-3.5 w-3.5" /> Edit</button>
                  <button onClick={() => toggle(apt)} className="btn btn-outline !px-3 !py-2 !text-[11px]">{apt.active ? 'Deactivate' : 'Activate'}</button>
                  <button onClick={() => setPendingRemove({ apt, hard: false })} className="btn btn-outline !px-3 !py-2 !text-[11px] !text-burgundy-700"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              </div>
            </GlassCard>
          ))}
        </div>
      )}

      {(creating || editing) && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-burgundy-950/60 p-4 backdrop-blur-md" onClick={close}>
          <GlassCard strong className="max-h-[92vh] w-full max-w-3xl overflow-y-auto p-7" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between">
              <div><p className="eyebrow">{editing ? `Editing ${editing.name}` : 'New Residence'}</p>
                <h2 className="mt-1 font-display text-3xl font-semibold text-charcoal">{editing ? 'Update apartment' : 'Add an apartment'}</h2></div>
              <button onClick={close} className="rounded-xl p-2 hover:bg-white/70"><X className="h-5 w-5" /></button>
            </div>
            {message && <p className="mt-3 rounded-xl bg-gold-50 p-3 text-xs text-burgundy-700">{message}</p>}
            <form onSubmit={save} className="mt-6 space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div><label className="field-label">Apartment name</label><input required className="field" value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
                <div><label className="field-label">Designation</label><input required className="field" value={form.designation || ''} onChange={(e) => setForm({ ...form, designation: e.target.value })} /></div>
                <div><label className="field-label">Floor / Location label</label><input required className="field" value={form.floor_label || ''} onChange={(e) => setForm({ ...form, floor_label: e.target.value })} /></div>
                <div><label className="field-label">Collection</label>
                  <GlassSelect value={form.category || 'one_bedroom'} onChange={(v) => setForm({ ...form, category: v as any })} options={[
                    { value: 'one_bedroom', label: 'One-Bedroom' }, { value: 'two_bedroom', label: 'Two-Bedroom' },
                  ]} />
                </div>
                <div><label className="field-label">Bedrooms</label><input type="number" min={1} max={10} className="field" value={form.bedrooms} onChange={(e) => setForm({ ...form, bedrooms: Number(e.target.value) })} /></div>
                <div><label className="field-label">Bathrooms</label><input type="number" min={1} max={10} className="field" value={form.bathrooms} onChange={(e) => setForm({ ...form, bathrooms: Number(e.target.value) })} /></div>
                <div><label className="field-label">Max guests</label><input type="number" min={1} max={20} className="field" value={form.max_guests} onChange={(e) => setForm({ ...form, max_guests: Number(e.target.value) })} /></div>
                <div><label className="field-label">Base nightly rate (₦)</label><input type="number" min={1} step={1000} className="field" value={form.base_price} onChange={(e) => setForm({ ...form, base_price: Number(e.target.value) })} /></div>
                <div><label className="field-label">Weekend nightly rate (₦)</label><input type="number" min={1} step={1000} className="field" value={form.weekend_price || ''} onChange={(e) => setForm({ ...form, weekend_price: Number(e.target.value) || undefined })} /></div>
                <div><label className="field-label">Popularity score</label><input type="number" min={0} max={1000} className="field" value={form.popularity} onChange={(e) => setForm({ ...form, popularity: Number(e.target.value) })} /></div>
              </div>
              <div><label className="field-label">Description</label>
                <textarea rows={3} required minLength={10} className="field" value={form.description || ''} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
              <div><label className="field-label">Amenities</label>
                <div className="mt-2 flex flex-wrap gap-2">{Object.entries(AMENITY_LABELS).map(([k, label]) => (
                  <button type="button" key={k} onClick={() => toggleAmenity(k)}
                    className={`chip cursor-pointer ${(form.amenities || []).includes(k) ? '!border-burgundy-700/30 !bg-burgundy-700 !text-ivory-50' : ''}`}>
                    {(form.amenities || []).includes(k) && <Check className="h-3 w-3" />}{label}
                  </button>
                ))}</div>
              </div>
              <div>
                <label className="field-label">Photographs (multiple)</label>
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-gold-400 bg-white/50 px-4 py-5 text-xs font-medium text-burgundy-700 hover:bg-white/80">
                  <Upload className="h-4 w-4" /> {uploading ? 'Uploading…' : 'Choose images (JPEG, PNG, WebP · max 5 MB each)'}
                  <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={(e) => uploadImages(e.target.files)} />
                </label>
                <div className="mt-3 flex flex-wrap gap-2">
                  {(form.images || []).map((src, i) => (
                    <div key={src + i} className="relative h-16 w-24 overflow-hidden rounded-xl border border-white">
                      <img src={src} alt="" className="h-full w-full object-cover" />
                      <button type="button" onClick={() => setForm({ ...form, images: (form.images || []).filter((_, n) => n !== i) })}
                        className="absolute right-1 top-1 rounded-full bg-burgundy-900/70 p-0.5 text-white"><X className="h-3 w-3" /></button>
                    </div>
                  ))}
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-burgundy-700" checked={!!form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Active listing</label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={close} className="btn btn-outline">Cancel</button>
                <button disabled={saving} className="btn btn-primary">{saving ? 'Saving…' : editing ? 'Save Changes' : 'Create Apartment'}</button>
              </div>
            </form>
          </GlassCard>
        </div>
      )}
      <GlassConfirm open={!!pendingRemove} title={`Deactivate ${pendingRemove?.apt.name || ''}?`}
        description="This apartment will be hidden from guests and removed from availability search. Existing bookings remain intact."
        confirmLabel="Deactivate" tone="danger"
        onConfirm={() => { if (pendingRemove) void remove(pendingRemove.apt, pendingRemove.hard) }}
        onClose={() => setPendingRemove(null)} />
    </div>
  )
}
