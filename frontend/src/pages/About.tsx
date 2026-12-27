import { Link } from 'react-router-dom'
import { ArrowRight, Check, ShieldCheck } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { FadeIn, GlassCard, SectionHeader } from '../components/Glass'

const VALUES = [
  { title: 'Quiet Luxury', text: 'Warm ivory interiors, rich burgundy accents, and brushed champagne finishes — composed rather than ostentatious.' },
  { title: 'Freedom of Home', text: 'Full kitchens, generous living areas, and dedicated workspace make every residence genuinely livable.' },
  { title: 'Attentive Service', text: 'A 24/7 concierge and security team who anticipate needs without intruding on your privacy.' },
  { title: 'Transparent Booking', text: 'Clear nightly rates, live availability, and secure verified payments with no hidden surprises.' },
]

export default function About() {
  const { site } = useApp()
  const c = site?.content
  return (
    <main>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <FadeIn>
            <p className="eyebrow">{c?.about.eyebrow || 'About Topayinks'}</p>
            <h1 className="mt-3 font-display text-5xl font-medium leading-[1.05] text-charcoal sm:text-6xl">
              {c?.about.title || 'A higher quality of living, in every detail.'}
            </h1>
            <p className="mt-6 text-[15px] leading-[1.85] text-charcoal-muted">{c?.about.body}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/apartments" className="btn btn-primary">Explore Residences <ArrowRight className="h-4 w-4" /></Link>
              <Link to="/contact" className="btn btn-outline">Speak with Us</Link>
            </div>
          </FadeIn>
          <div className="relative">
            <img src={c?.about.image || '/images/exterior.jpg'} alt="Topayinks Luxury Apartments" loading="lazy"
              className="aspect-[4/5] w-full rounded-[32px] object-cover shadow-glass-lg" />
            <GlassCard strong className="absolute -bottom-6 -left-4 max-w-[240px] p-5 sm:-left-8">
              <ShieldCheck className="h-6 w-6 text-gold-600" />
              <p className="mt-3 font-display text-2xl font-semibold text-burgundy-700">{site?.settings.brand_motto || 'A higher quality of living'}</p>
              <p className="mt-1 text-xs text-charcoal-muted">Eleven named residences · Three floors of calm</p>
            </GlassCard>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {(c?.about.stats || []).map((s) => (
            <GlassCard key={s.label} className="p-7 text-center">
              <p className="font-display text-5xl font-semibold text-burgundy-700">{s.value}</p>
              <p className="mt-2 text-xs uppercase tracking-[0.14em] text-charcoal-muted">{s.label}</p>
            </GlassCard>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <SectionHeader center eyebrow="Our Philosophy" title="Hospitality that respects your space." />
        <div className="grid gap-6 md:grid-cols-2">
          {VALUES.map((v, i) => (
            <FadeIn key={v.title} delay={i * 0.05}>
              <GlassCard hover className="h-full p-8">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-burgundy-50 text-burgundy-700"><Check className="h-5 w-5" /></div>
                <h3 className="mt-5 font-display text-2xl font-semibold text-charcoal">{v.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-charcoal-muted">{v.text}</p>
              </GlassCard>
            </FadeIn>
          ))}
        </div>
      </section>
    </main>
  )
}
