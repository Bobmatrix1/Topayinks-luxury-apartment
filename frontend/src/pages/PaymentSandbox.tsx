import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { CheckCircle2, XCircle, ShieldAlert, CreditCard } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { http } from '../lib/api'
import type { PaymentRecord } from '../lib/types'
import { formatDate, naira } from '../lib/utils'
import { GlassCard, LoadingState } from '../components/Glass'

export default function PaymentSandbox() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { toast } = useApp()
  const reference = params.get('reference') || ''
  const [payment, setPayment] = useState<PaymentRecord | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')

  useEffect(() => {
    http.get<{ items: PaymentRecord[] }>('/customers/payments')
      .then((r) => setPayment(r.items.find((p) => p.reference === reference) || null))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [reference])

  const resolve = async (outcome: 'success' | 'failed') => {
    setBusy(outcome)
    try {
      const res = await http.post<{ result: string }>('/payments/sandbox/resolve', { reference, outcome })
      toast(outcome === 'success' ? 'Payment verified and reservation confirmed.' : 'Payment declined. You can try again.', outcome === 'success' ? 'success' : 'error')
      navigate(`/payment/callback?reference=${encodeURIComponent(payment?.booking_reference || '')}&result=${res.result}`)
    } catch (e: any) {
      toast(e.message || 'Could not process test payment', 'error')
    } finally { setBusy('') }
  }

  if (loading) return <LoadingState text="Preparing test checkout…" />
  if (!payment) return <div className="mx-auto max-w-xl px-4 py-20"><GlassCard className="p-8 text-center"><p className="text-sm">Payment reference not found.</p><Link to="/dashboard" className="btn btn-primary mt-4">Back to dashboard</Link></GlassCard></div>

  return (
    <main className="mx-auto flex min-h-[80vh] max-w-xl items-center px-4 py-12">
      <GlassCard strong className="w-full p-8 sm:p-10">
        <div className="flex items-center gap-3 rounded-2xl border border-gold-300/60 bg-gold-50/80 p-4 text-xs text-charcoal-muted">
          <ShieldAlert className="h-5 w-5 shrink-0 text-gold-600" />
          <div><p className="font-semibold text-burgundy-700">Sandbox Payment Screen</p>
            <p className="mt-0.5">Development mode — no Paystack secret key configured. No real money will be charged. Choose an outcome to exercise the real server-side verification and idempotency engine.</p>
          </div>
        </div>
        <p className="eyebrow mt-8">Payment Details</p>
        <h1 className="mt-2 font-display text-4xl font-semibold text-charcoal">{naira(payment.amount)}</h1>
        <p className="mt-1 text-xs text-charcoal-muted">Booking {payment.booking_reference} · Created {formatDate(payment.created_at)}</p>
        <div className="mt-5 space-y-2 rounded-2xl bg-white/60 p-4 text-xs text-charcoal-muted">
          <div className="flex justify-between"><span>Reference</span><span className="font-mono text-charcoal">{payment.reference}</span></div>
          <div className="flex justify-between"><span>Currency</span><span>{payment.currency}</span></div>
          <div className="flex justify-between"><span>Method</span><span>Paystack test adapter</span></div>
        </div>
        <div className="mt-7 grid gap-3 sm:grid-cols-2">
          <button disabled={!!busy} onClick={() => resolve('success')} className="btn btn-primary !py-3.5">
            <CheckCircle2 className="h-4 w-4" /> {busy === 'success' ? 'Verifying…' : 'Simulate Success'}
          </button>
          <button disabled={!!busy} onClick={() => resolve('failed')} className="btn btn-outline !py-3.5">
            <XCircle className="h-4 w-4" /> {busy === 'failed' ? 'Processing…' : 'Simulate Failure'}
          </button>
        </div>
        <p className="mt-5 text-center text-[11px] text-charcoal-soft"><CreditCard className="mr-1 inline h-3.5 w-3.5" /> Card data is never collected in sandbox mode.</p>
      </GlassCard>
    </main>
  )
}
