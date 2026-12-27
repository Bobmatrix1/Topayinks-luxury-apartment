import { useEffect, useState } from 'react'
import { Search, Download, X, Receipt, Banknote, RotateCcw, Ban, CheckCircle2, LogIn, LogOut } from 'lucide-react'
import { http, openReceipt } from '../../lib/api'
import { formatDate, formatDateTime, naira } from '../../lib/utils'
import { EmptyState, ErrorState, GlassCard, LoadingState, StatusBadge } from '../../components/Glass'
import { GlassPrompt, type ModalField } from '../../components/GlassModal'
import { useApp } from '../../context/AppContext'
import GlassSelect from '../../components/GlassSelect'
import DatePicker from '../../components/DatePicker'

export default function AdminBookings() {
  const { toast } = useApp()
  const [items, setItems] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [detail, setDetail] = useState<any>(null)
  const [busy, setBusy] = useState('')
  const [promptState, setPromptState] = useState<{
    title: string; description?: string; fields: ModalField[]; confirmLabel: string
    onConfirm: (values: Record<string, string>) => void
  } | null>(null)

  const load = async () => {
    setLoading(true)
    try {
      const query = new URLSearchParams()
      if (q) query.set('q', q)
      if (status) query.set('status', status)
      if (dateFrom) query.set('date_from', dateFrom)
      if (dateTo) query.set('date_to', dateTo)
      const res = await http.get<{ items: any[] }>(`/admin/bookings?${query}`)
      setItems(res.items)
      setError('')
    } catch (e: any) { setError(e.message) }
    finally { setLoading(false) }
  }

  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t) }, [q, status, dateFrom, dateTo])

  const openDetail = async (id: string) => {
    try { setDetail(await http.get(`/admin/bookings/${id}`)) }
    catch (e: any) { toast(e.message, 'error') }
  }

  const act = async (path: string, body: any, label: string) => {
    if (!detail) return
    setBusy(label)
    try {
      await http.post(path, body)
      await openDetail(detail.booking.id)
      await load()
    } catch (e: any) { toast(e.message, 'error') }
    finally { setBusy('') }
  }

  const exportCsv = () => {
    const query = new URLSearchParams({ export: 'true' })
    if (q) query.set('q', q)
    if (status) query.set('status', status)
    const token = localStorage.getItem('topayinks_token')
    fetch(`/api/admin/bookings?${query}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      .then((r) => r.blob())
      .then((blob) => {
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a'); a.href = url; a.download = 'topayinks-bookings.csv'; a.click()
        setTimeout(() => URL.revokeObjectURL(url), 1000)
      })
  }

  return (
    <div className="space-y-6">
      <GlassCard className="p-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr_auto] lg:items-end">
          <div><label className="field-label">Search reference, guest, residence</label>
            <div className="relative"><Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal-soft" />
              <input className="field !pl-10" placeholder="TPY-… or email" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          </div>
          <div><label className="field-label">Status</label>
            <GlassSelect value={status} onChange={setStatus} options={[
              { value: '', label: 'All statuses' },
              ...['pending', 'awaiting_payment', 'confirmed', 'checked_in', 'checked_out', 'cancelled', 'refunded', 'expired'].map((s) => ({ value: s, label: s.replace(/_/g, ' ') })),
            ]} />
          </div>
          <div><label className="field-label">From</label><DatePicker value={dateFrom} onChange={setDateFrom} /></div>
          <div><label className="field-label">To</label><DatePicker value={dateTo} onChange={setDateTo} /></div>
          <button onClick={exportCsv} className="btn btn-outline !py-3 !text-xs"><Download className="h-4 w-4" /> Export CSV</button>
        </div>
      </GlassCard>

      {loading ? <LoadingState /> : error ? <ErrorState message={error} retry={load} /> : items.length === 0 ? (
        <EmptyState title="No bookings found" description="Try adjusting your search or filters." />
      ) : (
        <GlassCard className="overflow-x-auto p-5">
          <table className="w-full min-w-[860px] text-left text-xs">
            <thead className="border-b border-white/80 text-[10px] uppercase tracking-wider text-charcoal-soft">
              <tr><th className="pb-3">Reference</th><th className="pb-3">Guest</th><th className="pb-3">Residence</th><th className="pb-3">Stay</th><th className="pb-3">Amount</th><th className="pb-3">Status</th><th className="pb-3">Payment</th><th className="pb-3"></th></tr>
            </thead>
            <tbody className="divide-y divide-white/70">
              {items.map((b) => (
                <tr key={b.id} className="text-charcoal-muted hover:bg-white/40">
                  <td className="py-3 font-mono font-semibold text-burgundy-700">{b.reference}</td>
                  <td className="py-3"><p className="font-medium text-charcoal">{b.guest.full_name}</p><p className="text-[10px]">{b.guest.email}</p></td>
                  <td className="py-3">{b.apartment_name}</td>
                  <td className="py-3">{formatDate(b.check_in)} → {formatDate(b.check_out)}</td>
                  <td className="py-3 font-semibold text-charcoal">{naira(b.total)}<p className="text-[10px] font-normal">Paid {naira(b.paid_amount)}</p></td>
                  <td className="py-3"><StatusBadge status={b.status} /></td>
                  <td className="py-3"><StatusBadge status={b.payment_status} /></td>
                  <td className="py-3 text-right"><button onClick={() => openDetail(b.id)} className="btn btn-glass !px-3 !py-1.5 !text-[11px]">Manage</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </GlassCard>
      )}

      {detail && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-burgundy-950/60 p-4 backdrop-blur-md" onClick={() => setDetail(null)}>
          <GlassCard strong className="max-h-[90vh] w-full max-w-3xl overflow-y-auto p-7" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <div><p className="eyebrow">{detail.booking.reference}</p>
                <h2 className="mt-1 font-display text-3xl font-semibold text-charcoal">{detail.booking.apartment_name} · {detail.booking.guest.full_name}</h2>
                <div className="mt-2 flex gap-2"><StatusBadge status={detail.booking.status} /><StatusBadge status={detail.booking.payment_status} /></div>
              </div>
              <button onClick={() => setDetail(null)} className="rounded-xl p-2 hover:bg-white/70"><X className="h-5 w-5" /></button>
            </div>

            <div className="mt-6 grid gap-3 rounded-2xl bg-white/60 p-5 text-xs sm:grid-cols-2">
              <p><strong>Email:</strong> {detail.booking.guest.email}</p>
              <p><strong>Phone:</strong> {detail.booking.guest.phone}</p>
              <p><strong>Dates:</strong> {formatDate(detail.booking.check_in)} → {formatDate(detail.booking.check_out)} ({detail.booking.nights_count} nights)</p>
              <p><strong>Guests:</strong> {detail.booking.guests} · {detail.booking.floor_label}</p>
              <p><strong>Total:</strong> {naira(detail.booking.total)}</p>
              <p><strong>Paid:</strong> {naira(detail.booking.paid_amount)} · <strong>Balance:</strong> {naira(detail.booking.balance_due)}</p>
              {detail.booking.guest.special_requests && <p className="sm:col-span-2"><strong>Special requests:</strong> {detail.booking.guest.special_requests}</p>}
              {detail.booking.cancellation_request && <p className="sm:col-span-2 rounded-xl bg-gold-50 p-3"><strong>Cancellation request ({formatDateTime(detail.booking.cancellation_request.requested_at)}):</strong> {detail.booking.cancellation_request.reason}</p>}
            </div>

            <div className="mt-6">
              <p className="eyebrow">Transactions</p>
              <div className="mt-3 space-y-2">
                {detail.payments.length === 0 ? <p className="text-xs text-charcoal-muted">No payments yet.</p> : detail.payments.map((p: any) => (
                  <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/60 px-4 py-3 text-xs">
                    <span>{p.reference} · {p.provider} · {formatDateTime(p.paid_at || p.created_at)}</span>
                    <span className="flex items-center gap-2"><strong>{naira(p.amount)}</strong> <StatusBadge status={p.status} /></span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-7 border-t border-white/80 pt-6">
              <p className="eyebrow">Administrative Actions</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {detail.booking.status === 'awaiting_payment' && (
                  <button disabled={!!busy} onClick={() => setPromptState({
                    title: 'Record Offline Payment',
                    description: `Outstanding balance: ₦${Number(detail.booking.balance_due).toLocaleString('en-NG')}. This action is audit-logged.`,
                    confirmLabel: 'Record Payment',
                    fields: [
                      { name: 'amount', label: 'Amount received (NGN)', type: 'number', required: true, defaultValue: String(detail.booking.balance_due) },
                      { name: 'method', label: 'Payment method', required: true, defaultValue: 'Bank Transfer', placeholder: 'Bank Transfer, POS, Cash…' },
                      { name: 'reference', label: 'Bank / POS reference', required: true, defaultValue: 'OFFLINE-REF' },
                      { name: 'note', label: 'Note (optional)', placeholder: 'Teller number, verified by…' },
                    ],
                    onConfirm: (v) => act(`/admin/bookings/${detail.booking.id}/offline-payment`,
                      { amount: Number(v.amount), method: v.method, reference: v.reference, note: v.note || undefined }, 'offline'),
                  })} className="btn btn-primary !py-2.5 !text-xs"><Banknote className="h-3.5 w-3.5" /> Record Offline Payment</button>
                )}
                {detail.booking.status === 'confirmed' && (
                  <button disabled={!!busy} onClick={() => act(`/admin/bookings/${detail.booking.id}/status`, { status: 'checked_in' }, 'checkin')}
                    className="btn btn-primary !py-2.5 !text-xs"><LogIn className="h-3.5 w-3.5" /> Check In</button>
                )}
                {detail.booking.status === 'checked_in' && (
                  <button disabled={!!busy} onClick={() => act(`/admin/bookings/${detail.booking.id}/status`, { status: 'checked_out' }, 'checkout')}
                    className="btn btn-primary !py-2.5 !text-xs"><LogOut className="h-3.5 w-3.5" /> Check Out</button>
                )}
                {detail.booking.paid_amount > 0 && !['refunded', 'cancelled'].includes(detail.booking.status) && (
                  <button disabled={!!busy} onClick={() => setPromptState({
                    title: 'Process Refund',
                    description: 'A refund will be issued through the original payment provider and recorded in the audit log.',
                    confirmLabel: 'Process Refund',
                    fields: [{ name: 'reason', label: 'Reason for refund', required: true, defaultValue: 'Guest cancellation approved' }],
                    onConfirm: (v) => act(`/admin/bookings/${detail.booking.id}/refund`, { reason: v.reason }, 'refund'),
                  })} className="btn btn-outline !py-2.5 !text-xs !text-burgundy-700"><RotateCcw className="h-3.5 w-3.5" /> Process Refund</button>
                )}
                {detail.booking.paid_amount === 0 && ['awaiting_payment', 'confirmed'].includes(detail.booking.status) && (
                  <button disabled={!!busy} onClick={() => setPromptState({
                    title: 'Cancel Booking',
                    description: 'Inventory holds will be released and the guest will be notified.',
                    confirmLabel: 'Cancel Booking',
                    fields: [{ name: 'reason', label: 'Cancellation reason', required: true, defaultValue: 'Cancelled by administrator' }],
                    onConfirm: (v) => act(`/admin/bookings/${detail.booking.id}/cancel`, { reason: v.reason }, 'cancel'),
                  })} className="btn btn-outline !py-2.5 !text-xs !text-burgundy-700"><Ban className="h-3.5 w-3.5" /> Cancel Booking</button>
                )}
                <button onClick={() => openReceipt(detail.booking.id, true).catch((e: any) => toast(e.message, 'error'))}
                  className="btn btn-glass !py-2.5 !text-xs"><Receipt className="h-3.5 w-3.5" /> Booking Receipt</button>
                <button disabled={!!busy} onClick={() => act(`/admin/bookings/${detail.booking.id}/status`, { status: 'confirmed' }, 'confirm')}
                  className="btn btn-glass !py-2.5 !text-xs"><CheckCircle2 className="h-3.5 w-3.5" /> Mark Confirmed</button>
              </div>
              <p className="mt-3 text-[11px] text-charcoal-soft">All sensitive actions are recorded in the audit log with your account and IP address.</p>
            </div>

            {detail.audit.length > 0 && (
              <div className="mt-6 border-t border-white/80 pt-5">
                <p className="eyebrow">Audit Trail</p>
                <div className="mt-3 space-y-1.5 text-[11px] text-charcoal-muted">
                  {detail.audit.map((a: any) => <p key={a.id}>{formatDateTime(a.at)} · <strong>{a.actor}</strong> · {a.action}</p>)}
                </div>
              </div>
            )}
          </GlassCard>
        </div>
      )}
      <GlassPrompt open={!!promptState} title={promptState?.title || ''} description={promptState?.description}
        fields={promptState?.fields || []} confirmLabel={promptState?.confirmLabel || 'Submit'}
        onConfirm={(v) => promptState?.onConfirm(v)} onClose={() => setPromptState(null)} />
    </div>
  )
}
