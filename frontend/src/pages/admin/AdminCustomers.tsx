import { useEffect, useState } from 'react'
import { Search, Ban, CheckCircle2, CalendarDays, X } from 'lucide-react'
import { http } from '../../lib/api'
import { formatDateTime, naira } from '../../lib/utils'
import { GlassCard, LoadingState, StatusBadge } from '../../components/Glass'

export default function AdminCustomers() {
  const [items, setItems] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [q, setQ] = useState('')
  const [selected, setSelected] = useState<any>(null)

  const load = async () => {
    setLoading(true)
    try { setItems((await http.get<{ items: any[] }>(`/admin/customers${q ? `?q=${encodeURIComponent(q)}` : ''}`)).items) }
    finally { setLoading(false) }
  }
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t) }, [q])

  const setStatus = async (email: string, status: string) => {
    await http.patch(`/admin/customers/${encodeURIComponent(email)}/status`, { status })
    await load()
  }
  const viewHistory = async (email: string) => {
    const all = await http.get<{ items: any[] }>('/admin/bookings')
    setSelected({ customer: items.find((c) => c.email === email), bookings: all.items.filter((b) => b.guest.email === email) })
  }

  return (
    <div className="space-y-6">
      <div><p className="eyebrow">Guests</p><h2 className="mt-1 font-display text-3xl font-medium text-charcoal">Customer Management</h2></div>
      <GlassCard className="p-5">
        <div className="relative max-w-md"><Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal-soft" />
          <input className="field !pl-10" placeholder="Search name, email, phone" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      </GlassCard>
      {loading ? <LoadingState /> : items.length === 0 ? <GlassCard className="p-8 text-center text-sm text-charcoal-muted">No customers found.</GlassCard> : (
        <GlassCard className="overflow-x-auto p-5">
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead className="border-b border-white/80 text-[10px] uppercase tracking-wider text-charcoal-soft">
              <tr><th className="pb-3">Guest</th><th className="pb-3">Phone</th><th className="pb-3">Bookings</th><th className="pb-3">Total Spent</th><th className="pb-3">Joined</th><th className="pb-3">Status</th><th className="pb-3"></th></tr>
            </thead>
            <tbody className="divide-y divide-white/70">
              {items.map((c) => (
                <tr key={c.id} className="text-charcoal-muted">
                  <td className="py-3"><p className="font-semibold text-charcoal">{c.full_name}</p><p className="text-[10px]">{c.email}</p></td>
                  <td className="py-3">{c.phone || '—'}</td>
                  <td className="py-3 font-semibold text-charcoal">{c.booking_count}</td>
                  <td className="py-3">{naira(c.total_spent)}</td>
                  <td className="py-3">{formatDateTime(c.created_at)}</td>
                  <td className="py-3"><StatusBadge status={c.status} /></td>
                  <td className="py-3 text-right space-x-2">
                    <button onClick={() => viewHistory(c.email)} className="btn btn-glass !px-3 !py-1.5 !text-[11px]"><CalendarDays className="inline h-3.5 w-3.5" /> History</button>
                    <button onClick={() => setStatus(c.email, c.status === 'active' ? 'suspended' : 'active')}
                      className="btn btn-outline !px-3 !py-1.5 !text-[11px]">
                      {c.status === 'active' ? <Ban className="inline h-3.5 w-3.5" /> : <CheckCircle2 className="inline h-3.5 w-3.5" />}
                      {c.status === 'active' ? 'Suspend' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </GlassCard>
      )}

      {selected && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-burgundy-950/60 p-4 backdrop-blur-md" onClick={() => setSelected(null)}>
          <GlassCard strong className="max-h-[88vh] w-full max-w-2xl overflow-y-auto p-7" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between"><div><p className="eyebrow">Guest History</p>
              <h3 className="mt-1 font-display text-3xl font-semibold">{selected.customer.full_name}</h3>
              <p className="text-xs text-charcoal-muted">{selected.customer.email} · {selected.customer.phone}</p></div>
              <button onClick={() => setSelected(null)} className="rounded-xl p-2 hover:bg-white/70"><X className="h-5 w-5" /></button>
            </div>
            <div className="mt-6 space-y-2">
              {selected.bookings.length === 0 ? <p className="text-sm text-charcoal-muted">No reservations yet.</p> : selected.bookings.map((b: any) => (
                <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/60 p-4 text-xs">
                  <div><p className="font-semibold text-charcoal">{b.reference} · {b.apartment_name}</p>
                    <p className="text-charcoal-muted">{b.check_in} → {b.check_out} · {naira(b.total)}</p></div>
                  <StatusBadge status={b.status} />
                </div>
              ))}
            </div>
          </GlassCard>
        </div>
      )}
    </div>
  )
}
