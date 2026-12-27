import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  CalendarDays, User, CreditCard, Bell, Download, LogOut, ArrowRight, XCircle,
  Check, ShieldCheck, Clock, MapPin, Users, BedDouble, X,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { http, openReceipt } from '../lib/api'
import type { Booking, PaymentRecord, User as UserType } from '../lib/types'
import { formatDate, formatDateTime, naira } from '../lib/utils'
import { EmptyState, GlassCard, LoadingState, StatusBadge } from '../components/Glass'
import { GlassPrompt } from '../components/GlassModal'

type Tab = 'bookings' | 'profile' | 'payments' | 'notifications'

export default function Dashboard() {
  const { user, authLoading, logout, refreshUser, toast } = useApp()
  const navigate = useNavigate()
  const [tab, setTab] = useState<Tab>('bookings')
  const [bookings, setBookings] = useState<Booking[]>([])
  const [payments, setPayments] = useState<PaymentRecord[]>([])
  const [notifications, setNotifications] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<Booking | null>(null)
  const [profile, setProfile] = useState({ full_name: '', phone: '', notification_prefs: { email: true, sms: false, offers: true } })
  const [passwords, setPasswords] = useState({ current_password: '', new_password: '' })
  const [saving, setSaving] = useState(false)
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null)

  const load = async () => {
    setLoading(true)
    try {
      const [b, p, n] = await Promise.all([
        http.get<{ items: Booking[] }>('/bookings'),
        http.get<{ items: PaymentRecord[] }>('/customers/payments'),
        http.get<{ items: any[] }>('/auth/notifications'),
      ])
      setBookings(b.items); setPayments(p.items); setNotifications(n.items)
    } catch (e: any) { toast(e.message || 'Unable to load dashboard', 'error') }
    finally { setLoading(false) }
  }

  useEffect(() => {
    if (authLoading) return
    if (!user) { navigate('/auth?redirect=/dashboard'); return }
    setProfile({
      full_name: user.full_name || '', phone: user.phone || '',
      notification_prefs: user.notification_prefs || { email: true, sms: false, offers: true },
    })
    load()
  }, [user?.id, authLoading])

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true)
    try {
      await http.patch('/auth/profile', profile)
      await refreshUser()
      toast('Profile updated successfully.', 'success')
    } catch (err: any) { toast(err.message, 'error') }
    finally { setSaving(false) }
  }

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true)
    try {
      await http.post('/auth/password', passwords)
      setPasswords({ current_password: '', new_password: '' })
      toast('Password changed successfully.', 'success')
    } catch (err: any) { toast(err.message, 'error') }
    finally { setSaving(false) }
  }

  const requestCancel = async (b: Booking, reason: string) => {
    try {
      await http.post(`/bookings/${b.id}/cancel-request`, { reason })
      toast('Cancellation request sent to our reservations team.', 'success')
      load()
    } catch (err: any) { toast(err.message, 'error') }
  }

  const payBalance = async (b: Booking) => {
    try {
      const res = await http.post<{ authorization_url: string }>('/payments/initialize', { booking_id: b.id, payment_type: 'balance' })
      window.location.href = res.authorization_url
    } catch (err: any) { toast(err.message, 'error') }
  }

  if (authLoading || !user) return <LoadingState text="Opening your dashboard…" />

  const today = new Date().toISOString().slice(0, 10)
  const upcoming = bookings.filter((b) => b.check_out >= today && ['confirmed', 'checked_in', 'awaiting_payment', 'pending'].includes(b.status))
  const previous = bookings.filter((b) => !upcoming.includes(b))
  const unread = notifications.filter((n) => !n.read).length

  const TABS: { id: Tab; label: string; icon: any; count?: number }[] = [
    { id: 'bookings', label: 'My Reservations', icon: CalendarDays, count: bookings.length },
    { id: 'profile', label: 'Profile & Security', icon: User },
    { id: 'payments', label: 'Payment History', icon: CreditCard, count: payments.length },
    { id: 'notifications', label: 'Notifications', icon: Bell, count: unread },
  ]

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Guest Dashboard</p>
          <h1 className="mt-2 font-display text-5xl font-medium text-charcoal">Welcome, {user.full_name.split(' ')[0]}.</h1>
          <p className="mt-2 text-sm text-charcoal-muted">Manage your Topayinks stays, payments, and preferences in one place.</p>
        </div>
        <div className="flex gap-2">
          {user.role === 'admin' && <Link to="/admin" className="btn btn-glass !text-xs">Admin Console</Link>}
          <button onClick={logout} className="btn btn-outline !text-xs"><LogOut className="h-4 w-4" /> Sign Out</button>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <GlassCard className="p-3">
            <nav className="flex gap-1 overflow-x-auto no-scrollbar lg:flex-col" aria-label="Dashboard sections">
              {TABS.map((t) => (
                <button key={t.id} onClick={() => setTab(t.id)}
                  className={`flex shrink-0 items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium transition lg:w-full ${
                    tab === t.id ? 'bg-burgundy-700 text-ivory-50 shadow-sm' : 'text-charcoal-muted hover:bg-white/70'}`}>
                  <t.icon className="h-4 w-4" /> {t.label}
                  {!!t.count && <span className={`ml-auto rounded-full px-2 py-0.5 text-[10px] ${tab === t.id ? 'bg-white/20' : 'bg-gold-100 text-burgundy-700'}`}>{t.count}</span>}
                </button>
              ))}
            </nav>
          </GlassCard>
          <GlassCard className="mt-4 hidden p-5 lg:block">
            <p className="eyebrow">Need assistance?</p>
            <p className="mt-2 text-xs leading-relaxed text-charcoal-muted">Our concierge is available 24/7 for arrivals, special requests, and booking support.</p>
            <Link to="/contact" className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-burgundy-700 hover:underline">Contact concierge <ArrowRight className="h-3.5 w-3.5" /></Link>
          </GlassCard>
        </aside>

        <div className="min-w-0">
          {loading ? <LoadingState /> : <>
            {tab === 'bookings' && (
              <div className="space-y-8">
                <section>
                  <h2 className="mb-4 font-display text-3xl font-medium text-charcoal">Upcoming & Active</h2>
                  {upcoming.length === 0 ? (
                    <EmptyState title="No upcoming stays yet" description="Your next Topayinks residence is just a few clicks away."
                      action={<Link to="/apartments" className="btn btn-primary">Explore Residences</Link>} />
                  ) : <div className="space-y-4">{upcoming.map((b) => <BookingCard key={b.id} b={b} onView={() => setSelected(b)} />)}</div>}
                </section>
                <section>
                  <h2 className="mb-4 font-display text-3xl font-medium text-charcoal">Previous Bookings</h2>
                  {previous.length === 0 ? <GlassCard className="p-6 text-sm text-charcoal-muted">No previous reservations yet.</GlassCard>
                    : <div className="space-y-4">{previous.map((b) => <BookingCard key={b.id} b={b} onView={() => setSelected(b)} />)}</div>}
                </section>
              </div>
            )}

            {tab === 'profile' && (
              <div className="grid gap-6 md:grid-cols-2">
                <GlassCard className="p-7">
                  <p className="eyebrow">Personal Details</p>
                  <h2 className="mt-2 font-display text-2xl font-semibold text-charcoal">Edit profile</h2>
                  <form onSubmit={saveProfile} className="mt-5 space-y-4">
                    <div><label className="field-label">Full name</label><input className="field" required minLength={2} value={profile.full_name} onChange={(e) => setProfile({ ...profile, full_name: e.target.value })} /></div>
                    <div><label className="field-label">Email address</label><input className="field" value={user.email} disabled /></div>
                    <div><label className="field-label">Phone number</label><input className="field" required value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} /></div>
                    <div className="space-y-2 pt-2">
                      <p className="field-label">Notification preferences</p>
                      {([['email', 'Email notifications'], ['sms', 'SMS updates'], ['offers', 'Special offers']] as const).map(([k, label]) => (
                        <label key={k} className="flex cursor-pointer items-center justify-between rounded-xl bg-white/60 px-4 py-2.5 text-sm">
                          {label}<input type="checkbox" className="h-4 w-4 accent-burgundy-700"
                            checked={!!profile.notification_prefs?.[k]}
                            onChange={(e) => setProfile({ ...profile, notification_prefs: { ...profile.notification_prefs, [k]: e.target.checked } })} />
                        </label>
                      ))}
                    </div>
                    <button disabled={saving} className="btn btn-primary w-full !py-3"><Check className="h-4 w-4" /> {saving ? 'Saving…' : 'Save Changes'}</button>
                  </form>
                </GlassCard>
                <GlassCard className="p-7">
                  <p className="eyebrow">Security</p>
                  <h2 className="mt-2 font-display text-2xl font-semibold text-charcoal">Change password</h2>
                  <form onSubmit={changePassword} className="mt-5 space-y-4">
                    <div><label className="field-label">Current password</label>
                      <input type="password" required minLength={8} className="field" value={passwords.current_password}
                        onChange={(e) => setPasswords({ ...passwords, current_password: e.target.value })} /></div>
                    <div><label className="field-label">New password</label>
                      <input type="password" required minLength={8} className="field" value={passwords.new_password}
                        onChange={(e) => setPasswords({ ...passwords, new_password: e.target.value })} /></div>
                    <p className="text-xs text-charcoal-muted">Use at least 8 characters with a mix of letters, numbers, and symbols.</p>
                    <button disabled={saving} className="btn btn-outline w-full !py-3"><ShieldCheck className="h-4 w-4" /> Update Password</button>
                  </form>
                </GlassCard>
              </div>
            )}

            {tab === 'payments' && (
              <GlassCard className="overflow-hidden p-6">
                <p className="eyebrow">Payment History</p>
                <h2 className="mb-5 mt-2 font-display text-2xl font-semibold text-charcoal">All Transactions</h2>
                {payments.length === 0 ? <p className="text-sm text-charcoal-muted">No payments recorded yet.</p> : (
                  <div className="space-y-3">
                    {payments.map((p) => (
                      <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/70 bg-white/55 p-4">
                        <div>
                          <p className="text-sm font-semibold text-charcoal">{naira(p.amount)} <StatusBadge status={p.status} /></p>
                          <p className="mt-1 text-xs text-charcoal-muted">{p.booking_reference} · {p.reference} · {formatDateTime(p.paid_at || p.created_at)}</p>
                        </div>
                        {p.status === 'paid' && <button onClick={() => openReceipt(p.booking_id, true).catch((e) => toast(e.message, 'error'))}
                          className="btn btn-glass !py-2 !text-xs"><Download className="h-3.5 w-3.5" /> Receipt</button>}
                      </div>
                    ))}
                  </div>
                )}
              </GlassCard>
            )}

            {tab === 'notifications' && (
              <GlassCard className="p-6">
                <p className="eyebrow">Notifications</p>
                <h2 className="mb-5 mt-2 font-display text-2xl font-semibold text-charcoal">Your Updates</h2>
                {notifications.length === 0 ? <p className="text-sm text-charcoal-muted">You are all caught up.</p> : (
                  <div className="space-y-3">
                    {notifications.map((n) => (
                      <div key={n.id} className={`rounded-2xl border p-4 ${n.read ? 'border-white/70 bg-white/45' : 'border-gold-300/60 bg-gold-50/70'}`}>
                        <p className="text-sm font-semibold text-charcoal">{n.title}</p>
                        <p className="mt-1 text-xs text-charcoal-muted">{n.body}</p>
                        <p className="mt-2 text-[10px] text-charcoal-soft">{formatDateTime(n.created_at)}</p>
                      </div>
                    ))}
                  </div>
                )}
              </GlassCard>
            )}
          </>}
        </div>
      </div>

      {/* Booking detail modal */}
      {selected && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-burgundy-950/60 p-4 backdrop-blur-md" onClick={() => setSelected(null)}>
          <GlassCard strong className="max-h-[90vh] w-full max-w-2xl overflow-y-auto p-7" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="eyebrow">{selected.reference}</p>
                <h3 className="mt-1 font-display text-3xl font-semibold text-charcoal">{selected.apartment_name}</h3>
              </div>
              <button onClick={() => setSelected(null)} className="rounded-xl p-2 hover:bg-white/70"><X className="h-5 w-5" /></button>
            </div>
            <div className="mt-4 flex flex-wrap gap-2"><StatusBadge status={selected.status} /><StatusBadge status={selected.payment_status} /></div>
            <img src={selected.images?.[0]} alt="" className="mt-5 aspect-[16/7] w-full rounded-2xl object-cover" />
            <div className="mt-5 grid gap-3 rounded-2xl bg-white/60 p-5 text-xs sm:grid-cols-2">
              <p className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-gold-600" /> {formatDate(selected.check_in)} → {formatDate(selected.check_out)} ({selected.nights_count} nights)</p>
              <p className="flex items-center gap-2"><Users className="h-4 w-4 text-gold-600" /> {selected.guests} guests · {selected.rooms} room</p>
              <p className="flex items-center gap-2"><MapPin className="h-4 w-4 text-gold-600" /> {selected.floor_label}</p>
              <p className="flex items-center gap-2"><BedDouble className="h-4 w-4 text-gold-600" /> {selected.apartment_name} Residence</p>
            </div>
            <div className="mt-5 space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-charcoal-muted">Total stay</span><span className="font-semibold">{naira(selected.total)}</span></div>
              <div className="flex justify-between"><span className="text-charcoal-muted">Amount paid</span><span className="font-semibold text-emerald-700">{naira(selected.paid_amount)}</span></div>
              {selected.balance_due > 0 && <div className="flex justify-between"><span className="text-charcoal-muted">Balance due</span><span className="font-semibold text-burgundy-700">{naira(selected.balance_due)}</span></div>}
            </div>
            {selected.cancellation_request && (
              <p className="mt-4 rounded-xl bg-gold-50 p-3 text-xs text-charcoal-muted">
                <Clock className="mr-1 inline h-3.5 w-3.5 text-gold-600" /> Cancellation request pending: “{selected.cancellation_request.reason}”
              </p>
            )}
            <div className="mt-6 flex flex-wrap gap-2">
              {selected.status === 'awaiting_payment' && <Link to={`/checkout/${selected.reference}`} className="btn btn-primary !py-2.5 !text-xs">Complete Payment</Link>}
              {selected.status === 'confirmed' && selected.balance_due > 0 && <button onClick={() => payBalance(selected)} className="btn btn-primary !py-2.5 !text-xs">Pay Balance</button>}
              <button onClick={() => openReceipt(selected.id, true).catch((e) => toast(e.message, 'error'))} className="btn btn-outline !py-2.5 !text-xs"><Download className="h-3.5 w-3.5" /> Download Receipt</button>
              {['confirmed', 'awaiting_payment'].includes(selected.status) && !selected.cancellation_request && (
                <button onClick={() => setCancelTarget(selected)} className="btn btn-outline !py-2.5 !text-xs !text-burgundy-700"><XCircle className="h-3.5 w-3.5" /> Request Cancellation</button>
              )}
            </div>
          </GlassCard>
        </div>
      )}
      <GlassPrompt open={!!cancelTarget} title="Request Cancellation"
        description={`Reservation ${cancelTarget?.reference || ''} · ${cancelTarget?.apartment_name || ''}. Our reservations team will review your request.`}
        fields={[{ name: 'reason', label: 'Why would you like to cancel?', type: 'textarea', required: true, placeholder: 'Tell us about your change of plans…' }]}
        confirmLabel="Send Request"
        onConfirm={(v) => { if (cancelTarget) void requestCancel(cancelTarget, v.reason) }}
        onClose={() => setCancelTarget(null)} />
    </main>
  )
}

function BookingCard({ b, onView }: { b: Booking; onView: () => void }) {
  return (
    <GlassCard hover className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
      <img src={b.images?.[0] || '/images/room-one-a.jpg'} alt={b.apartment_name}
        className="h-32 w-full shrink-0 rounded-2xl object-cover sm:h-24 sm:w-32" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-display text-2xl font-semibold text-charcoal">{b.apartment_name}</h3>
          <StatusBadge status={b.status} />
        </div>
        <p className="mt-1 text-xs text-charcoal-muted">{b.reference} · {b.floor_label}</p>
        <p className="mt-2 text-xs text-charcoal-muted">{formatDate(b.check_in)} → {formatDate(b.check_out)} · {b.nights_count} nights · {b.guests} guests</p>
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-white/70 pt-3 sm:flex-col sm:items-end sm:border-0 sm:pt-0">
        <div className="text-right">
          <p className="font-display text-2xl font-semibold text-burgundy-700">{naira(b.total)}</p>
          <p className="text-[11px] text-charcoal-soft">{b.paid_amount > 0 ? `${naira(b.paid_amount)} paid` : 'Payment pending'}</p>
        </div>
        <button onClick={onView} className="btn btn-glass !py-2 !text-xs">Details <ArrowRight className="h-3.5 w-3.5" /></button>
      </div>
    </GlassCard>
  )
}
