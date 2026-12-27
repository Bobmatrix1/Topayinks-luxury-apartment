import { useEffect, useState } from 'react'
import { Bell, CheckCheck } from 'lucide-react'
import { http } from '../../lib/api'
import { formatDateTime } from '../../lib/utils'
import { useApp } from '../../context/AppContext'
import { GlassCard, LoadingState } from '../../components/Glass'

export default function AdminNotifications() {
  const { toast } = useApp()
  const [items, setItems] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  const load = () => http.get<{ items: any[] }>('/admin/notifications')
    .then((r) => setItems(r.items)).finally(() => setLoading(false))
  useEffect(() => { load() }, [])

  const markAll = async () => {
    await http.post('/admin/notifications/read-all')
    toast('All notifications marked as read.', 'success')
    load()
  }

  if (loading) return <LoadingState />

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="eyebrow">Operations Feed</p><h2 className="mt-1 font-display text-3xl font-medium text-charcoal">Notification Centre</h2>
          <p className="mt-1 text-xs text-charcoal-muted">New bookings, payments, cancellation requests, and inquiries.</p></div>
        <button onClick={markAll} className="btn btn-outline !text-xs"><CheckCheck className="h-4 w-4" /> Mark all read</button>
      </div>
      {items.length === 0 ? <GlassCard className="p-10 text-center text-sm text-charcoal-muted">No notifications yet.</GlassCard> : (
        <div className="space-y-3">
          {items.map((n) => (
            <GlassCard key={n.id} className={`flex items-start gap-4 p-5 ${!n.read ? 'border-gold-300/70 bg-gold-50/50' : ''}`}>
              <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${!n.read ? 'bg-burgundy-700 text-ivory-50' : 'bg-white/70 text-gold-600'}`}>
                <Bell className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-charcoal">{n.title}</p>
                <p className="mt-1 text-xs text-charcoal-muted">{n.body}</p>
                <p className="mt-2 text-[10px] uppercase tracking-wider text-charcoal-soft">{n.event?.replace(/_/g, ' ')} · {formatDateTime(n.created_at)}</p>
              </div>
            </GlassCard>
          ))}
        </div>
      )}
    </div>
  )
}
