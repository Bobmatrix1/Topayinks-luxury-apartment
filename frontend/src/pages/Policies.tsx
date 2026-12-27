import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { GlassCard } from '../components/Glass'

export default function Policies() {
  const { type } = useParams()
  const { site } = useApp()
  const key: 'booking' | 'privacy' | 'terms' = (['booking', 'privacy', 'terms'].includes(type || '')
    ? type : 'booking') as 'booking' | 'privacy' | 'terms'
  const titles = { booking: 'Booking Policies', privacy: 'Privacy Policy', terms: 'Terms & Conditions' }
  const text = site?.content.policies[key] || ''

  return (
    <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <Link to="/" className="mb-6 inline-flex items-center gap-2 text-xs font-semibold text-burgundy-700 hover:underline">
        <ArrowLeft className="h-4 w-4" /> Home
      </Link>
      <GlassCard strong className="p-8 sm:p-12">
        <p className="eyebrow">Topayinks Luxury Apartments</p>
        <h1 className="mt-3 font-display text-5xl font-medium text-charcoal">{titles[key]}</h1>
        <p className="mt-4 text-xs text-charcoal-soft">Last updated 2026 · {site?.settings.support_email}</p>
        <div className="mt-8 space-y-4 text-[15px] leading-[1.9] text-charcoal-muted">
          {text.split(/(?<=\.)\s+/).filter(Boolean).map((sentence, i) => <p key={i}>{sentence}</p>)}
        </div>
        <div className="mt-10 flex flex-wrap gap-2 border-t border-white/80 pt-6">
          {(Object.keys(titles) as Array<'booking' | 'privacy' | 'terms'>).map((k) => (
            <Link key={k} to={`/policies/${k}`} className={`btn !py-2 !text-xs ${k === key ? 'btn-primary' : 'btn-glass'}`}>{titles[k]}</Link>
          ))}
        </div>
      </GlassCard>
    </main>
  )
}
