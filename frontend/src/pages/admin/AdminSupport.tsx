import { useEffect, useState } from 'react'
import { Mail, MessageSquare, Shield, CheckCircle2 } from 'lucide-react'
import { http } from '../../lib/api'
import { formatDateTime } from '../../lib/utils'
import { GlassCard, LoadingState } from '../../components/Glass'
import GlassSelect from '../../components/GlassSelect'

export default function AdminSupport() {
  const [inquiries, setInquiries] = useState<any[]>([])
  const [outbox, setOutbox] = useState<any[]>([])
  const [logs, setLogs] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [section, setSection] = useState<'inquiries' | 'outbox' | 'audit'>('inquiries')

  useEffect(() => {
    Promise.all([
      http.get<{ items: any[] }>('/admin/inquiries'),
      http.get<{ items: any[] }>('/admin/email-outbox'),
      http.get<{ items: any[] }>('/admin/audit-logs'),
    ]).then(([i, o, l]) => { setInquiries(i.items); setOutbox(o.items); setLogs(l.items) })
      .finally(() => setLoading(false))
  }, [])

  const updateInquiry = async (id: string, status: string) => {
    await http.patch(`/admin/inquiries/${id}`, { status })
    setInquiries((prev) => prev.map((x) => x.id === id ? { ...x, status } : x))
  }

  if (loading) return <LoadingState />

  return (
    <div className="space-y-6">
      <div><p className="eyebrow">Guest Care & Governance</p><h2 className="mt-1 font-display text-3xl font-medium text-charcoal">Support & Audit</h2></div>
      <div className="flex gap-2 overflow-x-auto no-scrollbar">
        {([['inquiries', 'Customer Inquiries', MessageSquare], ['outbox', 'Email Outbox', Mail], ['audit', 'Audit Logs', Shield]] as const).map(([id, label, Icon]) => (
          <button key={id} onClick={() => setSection(id)}
            className={`btn shrink-0 !py-2.5 !text-xs ${section === id ? 'btn-primary' : 'btn-glass'}`}>
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>

      {section === 'inquiries' && (
        <div className="space-y-3">
          {inquiries.length === 0 ? <GlassCard className="p-8 text-center text-sm text-charcoal-muted">No customer inquiries yet.</GlassCard> :
            inquiries.map((i) => (
              <GlassCard key={i.id} className="p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div><p className="font-semibold text-charcoal">{i.subject}</p>
                    <p className="mt-1 text-xs text-charcoal-muted">{i.name} · {i.email}{i.phone ? ` · ${i.phone}` : ''} · {formatDateTime(i.created_at)}</p>
                  </div>
                  <div className="min-w-[150px]"><GlassSelect value={i.status} onChange={(v) => updateInquiry(i.id, v)} options={[{value:'new',label:'New'},{value:'in_progress',label:'In Progress'},{value:'resolved',label:'Resolved'}]} /></div>
                </div>
                <p className="mt-4 rounded-2xl bg-white/60 p-4 text-sm text-charcoal-muted">{i.message}</p>
                <a href={`mailto:${i.email}?subject=Re: ${encodeURIComponent(i.subject)}`} className="btn btn-outline mt-3 !py-2 !text-xs">Reply by Email</a>
              </GlassCard>
            ))}
        </div>
      )}

      {section === 'outbox' && (
        <GlassCard className="p-6">
          <p className="text-xs text-charcoal-muted">When SMTP or Resend credentials are configured, emails are delivered directly. Otherwise, all transactional emails are archived here so you can review them.</p>
          <div className="mt-5 space-y-3">
            {outbox.length === 0 ? <p className="text-sm text-charcoal-muted">No emails sent yet.</p> : outbox.map((m) => (
              <details key={m.id} className="rounded-2xl border border-white/80 bg-white/55 p-4 text-xs">
                <summary className="cursor-pointer font-semibold text-charcoal">{m.subject} → {m.to} <span className="ml-2 text-charcoal-soft">[{m.channel}]</span></summary>
                <p className="mt-2 text-charcoal-soft">{formatDateTime(m.created_at)}{m.error ? ` · Delivery error: ${m.error}` : ''}</p>
                <div className="mt-3 max-h-56 overflow-auto rounded-xl bg-white p-3" dangerouslySetInnerHTML={{ __html: m.html }} />
              </details>
            ))}
          </div>
        </GlassCard>
      )}

      {section === 'audit' && (
        <GlassCard className="overflow-x-auto p-6">
          <table className="w-full min-w-[650px] text-left text-xs">
            <thead className="border-b border-white/80 text-[10px] uppercase tracking-wider text-charcoal-soft">
              <tr><th className="pb-3">Timestamp</th><th className="pb-3">Actor</th><th className="pb-3">Action</th><th className="pb-3">Target</th><th className="pb-3">IP</th></tr>
            </thead>
            <tbody className="divide-y divide-white/70">
              {logs.map((l) => (
                <tr key={l.id} className="text-charcoal-muted">
                  <td className="py-2.5">{formatDateTime(l.at)}</td>
                  <td className="py-2.5 font-medium text-charcoal">{l.actor}</td>
                  <td className="py-2.5 font-mono text-burgundy-700">{l.action}</td>
                  <td className="py-2.5">{l.target}</td>
                  <td className="py-2.5">{l.ip || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </GlassCard>
      )}
    </div>
  )
}
