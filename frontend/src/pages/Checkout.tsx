import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ShieldCheck, Lock, Clock, CreditCard, CheckCircle2, AlertTriangle } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { http } from '../lib/api'
import type { Booking } from '../lib/types'
import { formatDate, naira } from '../lib/utils'
import { ErrorState, GlassCard, LoadingState, StatusBadge } from '../components/Glass'

export default function Checkout() {
  const { reference } = useParams()
  const navigate = useNavigate()
  const { user, toast, site } = useApp()
  const [booking, setBooking] = useState<Booking | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [paying, setPaying] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [form, setForm] = useState({ full_name: '', email: '', phone: '', special_requests: '' })

  useEffect(() => {
    if (!reference) return
    http.get<Booking>(`/bookings/reference/${reference}`)
      .then((b) => {
        setBooking(b)
        setForm({
          full_name: b.guest.full_name || '', email: b.guest.email || '',
          phone: b.guest.phone || '', special_requests: b.guest.special_requests || '',
        })
        setError('')
      })
      .catch((e) => setError(e.message || 'Booking not found'))
      .finally(() => setLoading(false))
  }, [reference, user?.id])

  useEffect(() => {
    if (!booking?.hold_expires_at) return
    const tick = () => {
      const diff = Math.max(0, Math.floor((new Date(booking.hold_expires_at).getTime() - Date.now()) / 1000))
      setSecondsLeft(diff)
    }
    tick()
    const t = window.setInterval(tick, 1000)
    return () => window.clearInterval(t)
  }, [booking?.hold_expires_at])

  const saveGuest = async () => {
    if (!booking) return
    await http.patch(`/bookings/${booking.id}/guest`, form)
  }

  const pay = async () => {
    if (!booking) return
    setPaying(true)
    try {
      await saveGuest()
      const res = await http.post<{ authorization_url: string; mode: string }>('/payments/initialize', {
        booking_id: booking.id, payment_type: 'deposit_or_full',
      })
      window.location.href = res.authorization_url
    } catch (e: any) {
      toast(e.message || 'Could not initialize payment', 'error')
      setPaying(false)
    }
  }

  if (loading) return <LoadingState text="Loading your reservation…" />
  if (error || !booking) return <div className="mx-auto max-w-3xl px-4 py-20"><ErrorState message={error || 'Reservation not found'} /></div>

  const awaiting = booking.status === 'awaiting_payment' || booking.status === 'pending'
  const mins = Math.floor(secondsLeft / 60)
  const secs = String(secondsLeft % 60).padStart(2, '0')

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <Link to="/dashboard" className="mb-6 inline-flex items-center gap-2 text-xs font-semibold text-burgundy-700 hover:underline">
        <ArrowLeft className="h-4 w-4" /> My Bookings
      </Link>
      <div className="mb-8">
        <p className="eyebrow">Secure Checkout · Step 2 of 2</p>
        <h1 className="mt-2 font-display text-5xl font-medium text-charcoal">Complete your reservation.</h1>
        <p className="mt-2 text-sm text-charcoal-muted">Booking reference <strong className="text-burgundy-700">{booking.reference}</strong></p>
      </div>

      {awaiting && secondsLeft > 0 && (
        <GlassCard className="mb-6 flex flex-wrap items-center justify-between gap-3 border-gold-300/60 bg-gold-50/70 p-4">
          <div className="flex items-center gap-3">
            <Clock className="h-5 w-5 text-gold-600" />
            <p className="text-sm font-medium text-charcoal">Your dates are held for <strong className="text-burgundy-700">{mins}:{secs}</strong></p>
          </div>
          <p className="text-xs text-charcoal-muted">Complete payment before the hold expires to confirm your stay.</p>
        </GlassCard>
      )}

      {!awaiting && (
        <GlassCard className="mb-6 flex items-center gap-3 p-5">
          {booking.status === 'confirmed' ? <CheckCircle2 className="h-5 w-5 text-emerald-600" /> : <AlertTriangle className="h-5 w-5 text-burgundy-700" />}
          <p className="text-sm font-medium text-charcoal">This reservation is <StatusBadge status={booking.status} /></p>
          <Link to="/dashboard" className="ml-auto text-xs font-semibold text-burgundy-700 hover:underline">View in dashboard →</Link>
        </GlassCard>
      )}

      <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-start">
        <div className="space-y-6">
          <GlassCard className="p-7">
            <p className="eyebrow">Guest Information</p>
            <h2 className="mt-2 font-display text-2xl font-semibold text-charcoal">Who is staying?</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2"><label className="field-label">Full name</label>
                <input className="field" required minLength={2} value={form.full_name} disabled={!awaiting}
                  onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))} />
              </div>
              <div><label className="field-label">Email address</label>
                <input type="email" className="field" required value={form.email} disabled={!awaiting}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
              </div>
              <div><label className="field-label">Phone number</label>
                <input className="field" required pattern="^[+0-9()\-\s]+$" value={form.phone} disabled={!awaiting}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} />
              </div>
              <div className="sm:col-span-2"><label className="field-label">Special requests (optional)</label>
                <textarea className="field" rows={3} placeholder="Arrival time, dietary needs, celebration…" disabled={!awaiting}
                  value={form.special_requests} onChange={(e) => setForm((f) => ({ ...f, special_requests: e.target.value }))} />
              </div>
            </div>
          </GlassCard>

          <GlassCard className="p-7">
            <p className="eyebrow">Payment Method</p>
            <h2 className="mt-2 font-display text-2xl font-semibold text-charcoal">Pay securely with Paystack</h2>
            <p className="mt-2 text-sm text-charcoal-muted">Debit cards, bank transfers, and other Nigerian payment methods supported by Paystack.</p>
            <div className="mt-5 flex flex-wrap gap-2">
              {['Debit Card', 'Bank Transfer', 'USSD', 'Bank App'].map((m) => <span key={m} className="chip">{m}</span>)}
            </div>
            {!site?.config.payments_live && (
              <div className="mt-5 rounded-2xl border border-gold-300/60 bg-gold-50/70 p-4 text-xs leading-relaxed text-charcoal-muted">
                <strong className="text-burgundy-700">Development / Sandbox mode:</strong> No Paystack secret key is configured.
                You will be redirected to a test payment screen where you can simulate success or failure. No real charge is made.
              </div>
            )}
            <button onClick={pay} disabled={paying || !awaiting || secondsLeft <= 0} className="btn btn-primary mt-6 w-full !py-4">
              <Lock className="h-4 w-4" /> {paying ? 'Opening secure checkout…' : `Pay ${naira(booking.pricing.amount_due_now)} & Confirm`}
            </button>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-charcoal-soft">
              <ShieldCheck className="h-3.5 w-3.5 text-gold-600" /> Card details are handled exclusively by Paystack. We never store them.
            </p>
          </GlassCard>
        </div>

        <GlassCard strong className="overflow-hidden">
          <img src={booking.images?.[0] || '/images/room-one-a.jpg'} alt={booking.apartment_name}
            className="h-44 w-full object-cover" />
          <div className="p-6">
            <p className="eyebrow">Your Residence</p>
            <h3 className="mt-1 font-display text-3xl font-semibold text-charcoal">{booking.apartment_name}</h3>
            <p className="mt-1 text-xs text-charcoal-muted">{booking.floor_label}</p>
            <div className="mt-5 grid grid-cols-2 gap-3 rounded-2xl bg-white/60 p-4 text-xs">
              <div><p className="text-charcoal-soft">Check-in</p><p className="mt-1 font-semibold text-charcoal">{formatDate(booking.check_in)}</p><p className="text-charcoal-soft">from {booking.check_in_time}</p></div>
              <div><p className="text-charcoal-soft">Check-out</p><p className="mt-1 font-semibold text-charcoal">{formatDate(booking.check_out)}</p><p className="text-charcoal-soft">by {booking.check_out_time}</p></div>
            </div>
            <div className="mt-5 space-y-2 text-sm">
              {booking.pricing.lines.map((l) => (
                <div key={l.date} className="flex justify-between text-xs text-charcoal-muted">
                  <span>{formatDate(l.date, { day: 'numeric', month: 'short' })} · {l.label}</span><span>{naira(l.amount)}</span>
                </div>
              ))}
              <div className="flex justify-between border-t border-white/80 pt-3 text-charcoal-muted"><span>Subtotal ({booking.nights_count} nights)</span><span>{naira(booking.pricing.subtotal)}</span></div>
              {booking.pricing.discount_amount > 0 && <div className="flex justify-between text-emerald-700"><span>Long-stay saving</span><span>−{naira(booking.pricing.discount_amount)}</span></div>}
              <div className="flex justify-between font-semibold text-charcoal"><span>Total stay</span><span>{naira(booking.total)}</span></div>
              <div className="flex justify-between rounded-xl bg-burgundy-50 px-3 py-2.5 font-semibold text-burgundy-700">
                <span><CreditCard className="mr-1 inline h-4 w-4" /> Due now</span><span>{naira(booking.pricing.amount_due_now)}</span>
              </div>
              {booking.pricing.balance_due > 0 && <p className="text-[11px] text-charcoal-soft">Remaining {naira(booking.pricing.balance_due)} payable before check-in.</p>}
            </div>
          </div>
        </GlassCard>
      </div>
    </main>
  )
}
