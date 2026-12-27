import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CheckCircle2, XCircle, Clock, ArrowRight } from 'lucide-react'
import { http, openReceipt } from '../lib/api'
import type { Booking } from '../lib/types'
import { naira } from '../lib/utils'
import { GlassCard, LoadingState } from '../components/Glass'

export default function PaymentCallback() {
  const [params] = useSearchParams()
  const reference = params.get('reference') || ''
  const trxref = params.get('trxref') || ''
  const [state, setState] = useState<'loading' | 'success' | 'failed' | 'pending'>('loading')
  const [booking, setBooking] = useState<Booking | null>(null)
  const [message, setMessage] = useState('')
  const ran = useRef(false)

  useEffect(() => {
    if (ran.current || !reference) return
    ran.current = true
    ;(async () => {
      try {
        const b = await http.get<Booking>(`/bookings/reference/${encodeURIComponent(reference)}`)
        setBooking(b)
        if (b.status === 'confirmed' || b.payment_status === 'paid') {
          setState('success')
          return
        }
        const payRef = trxref.startsWith('PAY-') ? trxref : b.payment_reference
        const res = await http.post<{ status: string; result: string }>(`/payments/verify/${payRef}`)
        const fresh = await http.get<Booking>(`/bookings/reference/${encodeURIComponent(reference)}`)
        setBooking(fresh)
        if (fresh.status === 'confirmed' || fresh.payment_status === 'paid') setState('success')
        else if (res.result.includes('failed')) { setState('failed'); setMessage('Your payment was declined. No reservation was confirmed.') }
        else { setState('pending'); setMessage('Your payment is still being processed. Please check your dashboard shortly.') }
      } catch (e: any) {
        setState('failed')
        setMessage(e.message || 'We could not verify this payment. Please contact support with your booking reference.')
      }
    })()
  }, [reference, trxref])

  if (state === 'loading') return <LoadingState text="Verifying your payment securely…" />

  const success = state === 'success'
  return (
    <main className="mx-auto flex min-h-[78vh] max-w-2xl items-center px-4 py-12">
      <GlassCard strong className="w-full p-8 text-center sm:p-12">
        <div className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl ${
          success ? 'bg-emerald-50 text-emerald-600' : state === 'pending' ? 'bg-gold-100 text-gold-600' : 'bg-burgundy-50 text-burgundy-700'
        }`}>
          {success ? <CheckCircle2 className="h-8 w-8" />
            : state === 'pending' ? <Clock className="h-8 w-8" /> : <XCircle className="h-8 w-8" />}
        </div>
        <p className="eyebrow mt-6">{reference}</p>
        <h1 className="mt-3 font-display text-4xl font-medium text-charcoal sm:text-5xl">
          {success ? 'Your stay is confirmed.' : state === 'pending' ? 'Payment is processing.' : 'Payment unsuccessful.'}
        </h1>
        <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-charcoal-muted">
          {success
            ? `Thank you for choosing Topayinks. A confirmation email and receipt have been sent for ${booking?.apartment_name || 'your residence'}.`
            : message}
        </p>
        {booking && (
          <div className="mx-auto mt-7 max-w-md space-y-2 rounded-2xl bg-white/60 p-5 text-left text-xs text-charcoal-muted">
            <div className="flex justify-between"><span>Residence</span><strong className="text-charcoal">{booking.apartment_name}</strong></div>
            <div className="flex justify-between"><span>Dates</span><strong className="text-charcoal">{booking.check_in} → {booking.check_out}</strong></div>
            <div className="flex justify-between"><span>Total</span><strong className="text-charcoal">{naira(booking.total)}</strong></div>
            <div className="flex justify-between"><span>Paid</span><strong className="text-emerald-700">{naira(booking.paid_amount)}</strong></div>
          </div>
        )}
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/dashboard" className="btn btn-primary">Go to My Bookings <ArrowRight className="h-4 w-4" /></Link>
          {success && booking && (
            <button onClick={() => openReceipt(booking.id, true).catch(() => {})} className="btn btn-outline">Download Receipt</button>
          )}
          {!success && <Link to="/apartments" className="btn btn-outline">Browse Residences</Link>}
        </div>
      </GlassCard>
    </main>
  )
}
