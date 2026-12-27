import { useEffect, useState } from 'react'
import { Send, AlertCircle, CheckCircle2, FileText, ExternalLink, Tags } from 'lucide-react'
import { http } from '../../lib/api'
import { useApp } from '../../context/AppContext'
import { formatDateTime, naira } from '../../lib/utils'
import { EmptyState, GlassCard, LoadingState, StatusBadge } from '../../components/Glass'
import { GlassConfirm } from '../../components/GlassModal'

export default function AdminIntake() {
  const { toast } = useApp()
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<any>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)

  useEffect(() => {
    http.get('/admin/intake').then(setData).finally(() => setLoading(false))
  }, [])

  const openDetail = async (id: string) => {
    try { setSelected(await http.get(`/admin/intake/${id}`)) }
    catch { /* ignore */ }
  }

  const submittedPrices = Object.entries((selected?.answers || {}) as Record<string, any>)
    .filter(([k, v]) => k.startsWith('apt::') && k.endsWith('::apt_base_price') && Number(v) > 0)
    .map(([k, v]) => ({ room: k.split('::')[1], price: Number(v) }))

  const applyPrices = async () => {
    if (!selected || !submittedPrices.length) return
    try {
      const res = await http.post<any>(`/admin/intake/${selected.id}/apply-prices`)
      toast(`${res.applied} apartment price(s) updated on the live website.`, 'success')
      setSelected(await http.get(`/admin/intake/${selected.id}`))
    } catch (e: any) { toast(e.message || 'Could not apply prices', 'error') }
  }

  if (loading) return <LoadingState text="Loading submissions…" />

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="eyebrow">Management Form</p><h2 className="mt-1 font-display text-3xl font-medium text-charcoal">Intake Responses</h2>
          <p className="mt-1 text-xs text-charcoal-muted">Submissions from the single-page management information form (/intake).</p></div>
        <a href="/intake" target="_blank" rel="noopener noreferrer" className="btn btn-outline !text-xs">
          Open Form <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      <GlassCard className={`flex items-center gap-3 p-4 text-xs ${data?.telegram_configured ? 'border-emerald-200 bg-emerald-50/60' : 'border-gold-300 bg-gold-50/70'}`}>
        {data?.telegram_configured ? <CheckCircle2 className="h-5 w-5 text-emerald-600" /> : <AlertCircle className="h-5 w-5 text-gold-600" />}
        <p>{data?.telegram_configured
          ? 'Telegram delivery is configured and active. Submissions are sent automatically to your chat.'
          : 'Telegram is not configured yet. Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in the backend .env to receive submissions in Telegram.'}</p>
      </GlassCard>

      {!data?.items?.length ? (
        <EmptyState title="No submissions yet" description="When management completes and submits the information form, the full report will appear here." />
      ) : (
        <div className="space-y-3">
          {data.items.map((item: any) => (
            <GlassCard key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-5">
              <div>
                <p className="font-semibold text-charcoal">{item.submitted_by} · <span className="font-mono text-burgundy-700">{item.id}</span></p>
                <p className="mt-1 text-xs text-charcoal-muted">{formatDateTime(item.created_at)} · {(item.files || []).length} attachment(s) · {Object.keys(item.answers || {}).length} answers</p>
              </div>
              <div className="flex items-center gap-2">
                {item.telegram?.sent ? <StatusBadge status="paid" /> : <StatusBadge status="awaiting_payment" />}
                <button onClick={() => openDetail(item.id)} className="btn btn-glass !py-2 !text-xs"><FileText className="h-3.5 w-3.5" /> View Report</button>
              </div>
            </GlassCard>
          ))}
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-burgundy-950/60 p-4 backdrop-blur-md" onClick={() => setSelected(null)}>
          <GlassCard strong className="max-h-[88vh] w-full max-w-3xl overflow-y-auto p-7" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <div><p className="eyebrow">{selected.id}</p><h3 className="mt-1 font-display text-3xl font-semibold">Submission Report</h3>
                <p className="mt-1 text-xs text-charcoal-muted">{formatDateTime(selected.created_at)} · Telegram sent: {selected.telegram?.sent ? 'Yes' : 'No'}</p></div>
              <button onClick={() => setSelected(null)} className="btn btn-glass !px-3 !py-1.5 !text-xs">Close</button>
            </div>
            {submittedPrices.length > 0 && (
              <div className="mt-5 rounded-2xl border border-gold-300/70 bg-gold-50/70 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div><p className="eyebrow">Current Prices Submitted</p>
                    <p className="mt-1 text-xs text-charcoal-muted">{submittedPrices.length} room price(s) ready to apply to the live website.</p></div>
                  <button onClick={() => setConfirmOpen(true)} className="btn btn-primary !py-2.5 !text-xs"><Tags className="h-3.5 w-3.5" /> Apply Prices to Website</button>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {submittedPrices.map((p) => (
                    <span key={p.room} className="chip !text-xs"><strong>{p.room}</strong> · {naira(p.price)}</span>
                  ))}
                </div>
              </div>
            )}
            <pre className="mt-5 max-h-[55vh] overflow-auto whitespace-pre-wrap rounded-2xl bg-white/70 p-5 font-sans text-xs leading-relaxed text-charcoal">{selected.summary || JSON.stringify(selected.answers, null, 2)}</pre>
          </GlassCard>
        </div>
      )}

      <GlassConfirm open={confirmOpen} title="Apply current prices to the website?"
        description={`${submittedPrices.length} room price(s) from this submission will update the live apartment listings. Every change is recorded in the audit log.`}
        confirmLabel="Apply Prices" onConfirm={applyPrices} onClose={() => setConfirmOpen(false)} />
    </div>
  )
}
