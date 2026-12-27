import { useEffect, useState } from 'react'
import {
  CalendarCheck, Wallet, Building2, Clock, CheckCircle2, LogIn, LogOut as LogOutIcon, Bell, MessageSquare,
} from 'lucide-react'
import { http } from '../../lib/api'
import { formatDate, naira } from '../../lib/utils'
import { ErrorState, GlassCard, LoadingState, StatusBadge } from '../../components/Glass'

export default function AdminOverview({ onNavigate }: { onNavigate: (tab: any) => void }) {
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    http.get('/admin/overview').then(setData).catch((e) => setError(e.message)).finally(() => setLoading(false))
  }, [])

  if (loading) return <LoadingState text="Loading analytics…" />
  if (error || !data) return <ErrorState message={error || 'Unable to load overview'} />

  const s = data.stats
  const cards = [
    { label: 'Total Reservations', value: s.total_reservations, icon: CalendarCheck, tone: 'text-burgundy-700 bg-burgundy-50' },
    { label: 'Total Revenue', value: naira(s.total_revenue), icon: Wallet, tone: 'text-gold-600 bg-gold-100' },
    { label: 'Available Apartments', value: `${s.available_apartments} / ${s.total_apartments}`, icon: Building2, tone: 'text-emerald-700 bg-emerald-50' },
    { label: 'Occupied Today', value: s.occupied_apartments, icon: CheckCircle2, tone: 'text-sky-700 bg-sky-50' },
    { label: 'Pending Reservations', value: s.pending_reservations, icon: Clock, tone: 'text-amber-700 bg-amber-50' },
    { label: 'Confirmed Stays', value: s.confirmed_reservations, icon: CalendarCheck, tone: 'text-emerald-700 bg-emerald-50' },
    { label: "Today's Check-ins", value: s.todays_checkins, icon: LogIn, tone: 'text-sky-700 bg-sky-50' },
    { label: "Today's Check-outs", value: s.todays_checkouts, icon: LogOutIcon, tone: 'text-burgundy-700 bg-burgundy-50' },
  ]
  const maxRevenue = Math.max(1, ...data.monthly_revenue.map((m: any) => m.revenue))

  return (
    <div className="space-y-8">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => (
          <GlassCard key={c.label} hover className="p-5">
            <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${c.tone}`}><c.icon className="h-5 w-5" strokeWidth={1.7} /></div>
            <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-charcoal-soft">{c.label}</p>
            <p className="mt-1 font-display text-3xl font-semibold text-charcoal">{c.value}</p>
          </GlassCard>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_0.6fr]">
        <GlassCard className="p-7">
          <div className="flex items-center justify-between">
            <div><p className="eyebrow">Revenue</p><h2 className="mt-1 font-display text-2xl font-semibold text-charcoal">Monthly revenue</h2></div>
            <span className="chip">{data.booking_analytics.occupancy_rate}% occupancy today</span>
          </div>
          <div className="mt-8 flex h-56 items-end gap-2 sm:gap-3">
            {data.monthly_revenue.map((m: any) => (
              <div key={m.key} className="group flex flex-1 flex-col items-center gap-2">
                <div className="flex w-full flex-1 items-end">
                  <div title={naira(m.revenue)} className="w-full rounded-t-xl bg-gradient-to-t from-burgundy-800 to-gold-400/80 transition-all duration-500 group-hover:from-burgundy-700"
                    style={{ height: `${Math.max(4, (m.revenue / maxRevenue) * 100)}%` }} />
                </div>
                <span className="text-[9px] font-medium text-charcoal-soft sm:text-[10px]">{m.month.split(' ')[0]}</span>
              </div>
            ))}
          </div>
        </GlassCard>

        <div className="space-y-6">
          <GlassCard className="p-6">
            <p className="eyebrow">Booking Analytics</p>
            <div className="mt-5 space-y-3 text-sm">
              <div className="flex justify-between"><span className="text-charcoal-muted">Average stay</span><strong>{data.booking_analytics.avg_nights} nights</strong></div>
              <div className="flex justify-between"><span className="text-charcoal-muted">Refunded total</span><strong>{naira(s.refunded_total)}</strong></div>
              <div className="flex justify-between"><span className="text-charcoal-muted">Unread notifications</span><strong>{data.unread_notifications}</strong></div>
              <div className="flex justify-between"><span className="text-charcoal-muted">Open inquiries</span><strong>{data.unhandled_inquiries}</strong></div>
              <div className="flex justify-between"><span className="text-charcoal-muted">Cancellation requests</span><strong>{s.cancellation_requests}</strong></div>
            </div>
            <button onClick={() => onNavigate('notifications')} className="btn btn-outline mt-5 w-full !py-2.5 !text-xs">
              <Bell className="h-4 w-4" /> Notification Centre
            </button>
          </GlassCard>
          {s.cancellation_requests > 0 && (
            <GlassCard className="border-gold-300/60 bg-gold-50/60 p-5 text-xs text-charcoal-muted">
              <MessageSquare className="mb-2 h-5 w-5 text-gold-600" />
              {s.cancellation_requests} guest cancellation {s.cancellation_requests === 1 ? 'request' : 'requests'} awaiting review.
              <button onClick={() => onNavigate('bookings')} className="mt-2 block font-semibold text-burgundy-700 hover:underline">Review bookings →</button>
            </GlassCard>
          )}
        </div>
      </div>

      <GlassCard className="overflow-hidden p-6">
        <div className="mb-4 flex items-center justify-between">
          <div><p className="eyebrow">Activity</p><h2 className="mt-1 font-display text-2xl font-semibold text-charcoal">Recent reservations</h2></div>
          <button onClick={() => onNavigate('bookings')} className="text-xs font-semibold text-burgundy-700 hover:underline">View all →</button>
        </div>
        {data.recent_bookings.length === 0 ? <p className="text-sm text-charcoal-muted">No reservations yet.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead className="border-b border-white/80 text-[10px] uppercase tracking-wider text-charcoal-soft">
                <tr><th className="pb-3">Reference</th><th className="pb-3">Guest</th><th className="pb-3">Residence</th><th className="pb-3">Dates</th><th className="pb-3">Total</th><th className="pb-3">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-white/70">
                {data.recent_bookings.map((b: any) => (
                  <tr key={b.id} className="text-charcoal-muted">
                    <td className="py-3 font-mono font-semibold text-burgundy-700">{b.reference}</td>
                    <td className="py-3">{b.guest.full_name}</td>
                    <td className="py-3">{b.apartment_name}</td>
                    <td className="py-3">{formatDate(b.check_in)} → {formatDate(b.check_out)}</td>
                    <td className="py-3 font-semibold text-charcoal">{naira(b.total)}</td>
                    <td className="py-3"><StatusBadge status={b.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>
    </div>
  )
}
