import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ArrowRight, Star, Quote, Check, MapPin, Gift, ChevronRight, ShieldCheck,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { http } from '../lib/api'
import type { Apartment } from '../lib/types'
import { FadeIn, GlassCard, LoadingState, SectionHeader } from '../components/Glass'
import { Icon } from '../components/Icons'
import BookingSearchPanel from '../components/BookingSearchPanel'
import ApartmentCard from '../components/ApartmentCard'
import { naira, whatsappLink } from '../lib/utils'

export default function Home() {
  const { site, toast } = useApp()
  const [apartments, setApartments] = useState<Apartment[]>([])
  const [loading, setLoading] = useState(true)
  const [email, setEmail] = useState('')
  const [subscribing, setSubscribing] = useState(false)

  useEffect(() => {
    http.get<{ items: Apartment[] }>('/apartments')
      .then((r) => setApartments(r.items))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const c = site?.content
  const s = site?.settings
  const featured = [...apartments].sort((a, b) => (b.popularity || 0) - (a.popularity || 0)).slice(0, 6)
  const categoryFrom = (category: string) => {
    const prices = apartments.filter((a) => a.category === category).map((a) => Number(a.base_price))
    return prices.length ? Math.min(...prices) : null
  }
  const oneFrom = categoryFrom('one_bedroom')
  const twoFrom = categoryFrom('two_bedroom')

  const subscribe = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubscribing(true)
    try {
      const res = await http.post<{ message: string }>('/newsletter', { email })
      toast(res.message, 'success')
      setEmail('')
    } catch (err: any) {
      toast(err.message, 'error')
    } finally { setSubscribing(false) }
  }

  return (
    <main>
      {/* 1. HERO */}
      <section className="relative isolate min-h-[88vh] overflow-hidden pt-10 sm:pt-14">
        <div className="absolute inset-0 -z-10">
          <img src={c?.hero.image || '/images/hero.jpg'} alt="Topayinks luxury apartment living room"
            className="h-full w-full object-cover object-center" {...{fetchpriority:"high"} as any} />
          <div className="absolute inset-0 bg-gradient-to-b from-burgundy-900/60 via-burgundy-900/35 to-ivory-100/95" />
          <div className="absolute inset-0 bg-gradient-to-r from-burgundy-900/55 via-transparent to-transparent" />
        </div>
        <div className="mx-auto flex min-h-[70vh] max-w-7xl flex-col justify-center px-4 pb-8 pt-10 sm:px-6 lg:px-8">
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} className="max-w-3xl">
            <span className="glass-dark inline-flex items-center gap-2 rounded-full px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.26em] text-gold-200">
              {c?.hero.eyebrow || 'Topayinks Luxury Apartments'}
            </span>
            <h1 className="mt-6 font-display text-[clamp(3rem,7vw,5.75rem)] font-medium leading-[0.98] tracking-[-0.02em] text-ivory-50 drop-shadow-sm">
              {c?.hero.title || 'Your Comfort. Your Space. Your Stay.'}
            </h1>
            <p className="mt-6 max-w-xl text-[15px] leading-relaxed text-ivory-100/90 sm:text-base">
              {c?.hero.subtitle || 'Thoughtfully appointed serviced apartments where quiet elegance meets the freedom of home.'}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#featured" className="btn btn-gold !px-7 !py-3.5">
                {c?.hero.cta_label || 'Book Your Stay'} <ArrowRight className="h-4 w-4" />
              </a>
              <Link to="/apartments" className="btn glass-dark !py-3.5">Explore Residences</Link>
            </div>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 32 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="mt-12 sm:mt-16">
            <div className="mb-3 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.2em] text-ivory-50/90">
              <span className="h-px w-6 bg-gold-300" /> Check availability
            </div>
            <BookingSearchPanel />
          </motion.div>
        </div>
      </section>

      {/* 2. RATES / SIGNATURE RESIDENCES */}
      <section id="featured" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
          <SectionHeader eyebrow="Featured Residences" title="Eleven addresses. One standard of excellence."
            subtitle="Choose from serene one-bedroom retreats or generous two-bedroom residences — each named after an iconic city and crafted for effortless living." />
          <Link to="/apartments" className="btn btn-outline shrink-0 md:mb-10">
            View All 11 Apartments <ChevronRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 mb-10 grid gap-4 sm:grid-cols-2">
          <GlassCard className="flex items-center justify-between gap-4 p-5 sm:p-6">
            <div>
              <p className="eyebrow">One-Bedroom Collection</p>
              <p className="mt-1 font-display text-3xl font-semibold text-burgundy-700">{oneFrom !== null ? `${naira(oneFrom)}` : 'Current rates'} <span className="font-sans text-xs font-normal text-charcoal-muted">{oneFrom !== null ? '/ night · from' : 'on request'}</span></p>
              <p className="mt-1 text-xs text-charcoal-muted">Rome · Lisbon · California · Casablanca · Barcelona · New Jersey · Istanbul</p>
            </div>
            <Link to="/apartments?category=one_bedroom" className="btn btn-glass !px-4 !py-2.5 !text-xs shrink-0">Explore</Link>
          </GlassCard>
          <GlassCard className="flex items-center justify-between gap-4 p-5 sm:p-6">
            <div>
              <p className="eyebrow">Two-Bedroom Collection</p>
              <p className="mt-1 font-display text-3xl font-semibold text-burgundy-700">{twoFrom !== null ? `${naira(twoFrom)}` : 'Current rates'} <span className="font-sans text-xs font-normal text-charcoal-muted">{twoFrom !== null ? '/ night · from' : 'on request'}</span></p>
              <p className="mt-1 text-xs text-charcoal-muted">Paris · New York · Dubai · Tokyo</p>
            </div>
            <Link to="/apartments?category=two_bedroom" className="btn btn-glass !px-4 !py-2.5 !text-xs shrink-0">Explore</Link>
          </GlassCard>
        </div>

        {loading ? <LoadingState text="Preparing our residences…" /> : (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {featured.map((apt, i) => <FadeIn key={apt.id} delay={i * 0.05}><ApartmentCard apartment={apt} /></FadeIn>)}
          </div>
        )}
      </section>

      {/* 3. WHY CHOOSE US */}
      <section className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <SectionHeader center eyebrow="The Topayinks Difference" title="Designed around the way you actually live."
          subtitle="Every detail is considered so your stay feels effortless from arrival to departure." />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {(c?.why_choose_us || []).map((item, i) => (
            <FadeIn key={item.title} delay={i * 0.05}>
              <GlassCard hover className="h-full p-7">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-burgundy-700/10 text-burgundy-700">
                  <Icon name={item.icon} className="h-6 w-6" />
                </div>
                <h3 className="mt-5 font-display text-2xl font-semibold text-charcoal">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-charcoal-muted">{item.text}</p>
              </GlassCard>
            </FadeIn>
          ))}
        </div>
      </section>

      {/* 4. AMENITIES */}
      <section id="amenities" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-[0.9fr_1.1fr]">
          <FadeIn>
            <SectionHeader eyebrow="Amenities" title="Everything you need, nothing you don't."
              subtitle="Thoughtful conveniences that turn a stay into a rhythm — from high-speed connectivity to resort-inspired leisure." />
            <div className="relative overflow-hidden rounded-[28px]">
              <img src="/images/amenities-pool.jpg" alt="Swimming pool at Topayinks" loading="lazy"
                className="aspect-[16/11] w-full object-cover" />
              <div className="glass-dark absolute bottom-4 left-4 right-4 rounded-2xl p-4">
                <p className="text-sm font-medium">Resort-inspired leisure, right at home</p>
                <p className="mt-1 text-xs text-ivory-200/80">Pool · Fitness studio · 24/7 security · Secure parking</p>
              </div>
            </div>
          </FadeIn>
          <div className="grid gap-3 sm:grid-cols-2">
            {(c?.amenities || []).map((a, i) => (
              <FadeIn key={a.name} delay={i * 0.03}>
                <GlassCard className="flex h-full items-start gap-3 p-5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold-100 text-gold-600">
                    <Icon name={a.icon} className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-charcoal">{a.name}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-charcoal-muted">{a.description}</p>
                  </div>
                </GlassCard>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* 5. EXPERIENCE */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-[36px] bg-burgundy-900">
          <img src={c?.experience.image || '/images/experience-lounge.jpg'} alt="The Topayinks lifestyle experience"
            loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-45" />
          <div className="absolute inset-0 bg-gradient-to-r from-burgundy-900/95 via-burgundy-900/70 to-transparent" />
          <div className="relative grid items-center gap-10 p-8 sm:p-14 lg:grid-cols-2">
            <div>
              <p className="eyebrow !text-gold-300">{c?.experience.eyebrow || 'The Experience'}</p>
              <h2 className="mt-3 font-display text-4xl font-medium leading-tight text-ivory-50 sm:text-5xl">
                {c?.experience.title || 'Live beautifully, wherever you are.'}
              </h2>
              <p className="mt-5 max-w-lg text-sm leading-relaxed text-ivory-200/85">{c?.experience.body}</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link to="/book" className="btn btn-gold">Find Your Residence <ArrowRight className="h-4 w-4" /></Link>
                <a href={whatsappLink(s?.whatsapp_phone || '', 'Hello Topayinks, I would like to know more about your apartments.')}
                  target="_blank" rel="noopener noreferrer" className="btn glass-dark !text-ivory-50">Speak with Concierge</a>
              </div>
            </div>
            <div className="hidden lg:flex justify-end">
              <img src={c?.experience.secondary_image || '/images/experience-detail.jpg'} alt="Refined apartment interior"
                loading="lazy" className="glass-dark aspect-[4/5] w-72 rounded-[28px] object-cover p-2" />
            </div>
          </div>
        </div>
      </section>

      {/* 6. TESTIMONIALS */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <SectionHeader center eyebrow="Guest Stories" title="Words from the people who stayed with us."
          subtitle="Real experiences from guests who made Topayinks their home away from home." />
        <div className="grid gap-6 md:grid-cols-3">
          {(c?.testimonials || []).map((t, i) => (
            <FadeIn key={t.name} delay={i * 0.06}>
              <GlassCard className="flex h-full flex-col p-7">
                <Quote className="h-8 w-8 text-gold-400" strokeWidth={1.3} />
                <div className="mt-4 flex gap-1">
                  {Array.from({ length: t.rating }, (_, n) => <Star key={n} className="h-4 w-4 fill-gold-400 text-gold-400" />)}
                </div>
                <p className="mt-4 flex-1 text-sm leading-relaxed text-charcoal-muted">“{t.comment}”</p>
                <div className="mt-6 border-t border-white/70 pt-4">
                  <p className="font-semibold text-charcoal">{t.name}</p>
                  <p className="text-xs text-charcoal-soft">{t.apartment} Residence · {t.date}</p>
                </div>
              </GlassCard>
            </FadeIn>
          ))}
        </div>
      </section>

      {/* 7. SPECIAL OFFERS */}
      <section id="offers" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <SectionHeader eyebrow="Special Offers" title="A little more value, for every kind of stay."
          subtitle="Long-stay savings are applied automatically at checkout. Use a seasonal code when booking to unlock additional benefits." />
        <div className="grid gap-6 md:grid-cols-3">
          {(c?.offers || []).filter((o) => o.active).map((o, i) => (
            <FadeIn key={o.id} delay={i * 0.06}>
              <GlassCard hover className="group overflow-hidden p-3">
                <div className="relative overflow-hidden rounded-[20px]">
                  <img src={o.image} alt={o.title} loading="lazy" className="aspect-[16/10] w-full object-cover transition duration-700 group-hover:scale-105" />
                  <span className="badge absolute left-3 top-3 border border-white/40 bg-white/90 text-burgundy-700 backdrop-blur">
                    <Gift className="h-3 w-3" /> {o.tag}
                  </span>
                </div>
                <div className="px-3 pb-3 pt-5">
                  <h3 className="font-display text-2xl font-semibold text-charcoal">{o.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-charcoal-muted">{o.description}</p>
                  <div className="mt-5 flex items-center justify-between border-t border-white/70 pt-4">
                    <span className="rounded-xl border border-dashed border-gold-400 bg-gold-50 px-3 py-1.5 font-mono text-xs font-semibold text-burgundy-700">{o.code}</span>
                    <Link to="/apartments" className="text-xs font-semibold text-burgundy-700 hover:underline">Explore stays →</Link>
                  </div>
                </div>
              </GlassCard>
            </FadeIn>
          ))}
        </div>
      </section>

      {/* 8. LOCATION */}
      <section id="location" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-[1fr_1.15fr]">
          <div>
            <SectionHeader eyebrow="Location" title="Well connected, wonderfully peaceful."
              subtitle="Our residences are positioned for easy access to dining, shopping, and business districts while offering a quiet retreat at the end of the day." />
            <GlassCard className="p-6">
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-5 w-5 text-burgundy-700" />
                <div>
                  <p className="text-sm font-semibold text-charcoal">{s?.address}</p>
                  <p className="mt-1 text-xs text-charcoal-muted">{s?.city} · Exact directions shared on confirmation</p>
                </div>
              </div>
              <div className="mt-6 space-y-3">
                {(s?.nearby_attractions || []).map((a) => (
                  <div key={a.name} className="flex items-center justify-between border-t border-white/70 pt-3 text-sm">
                    <span className="text-charcoal-muted">{a.name}</span>
                    <span className="font-medium text-charcoal">{a.distance}</span>
                  </div>
                ))}
              </div>
              <div className="mt-6 flex items-center gap-2 rounded-2xl bg-burgundy-50/70 p-3.5 text-xs text-burgundy-700">
                <ShieldCheck className="h-4 w-4 shrink-0" /> Secure on-site parking & 24/7 controlled access.
              </div>
            </GlassCard>
          </div>
          <div className="glass overflow-hidden rounded-[28px] p-3">
            <iframe title="Topayinks Luxury Apartments map" src={s?.map_embed_url}
              className="h-[420px] w-full rounded-[20px] border-0" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
          </div>
        </div>
      </section>

      {/* 9. NEWSLETTER */}
      <section className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
        <GlassCard strong className="relative overflow-hidden p-8 text-center sm:p-12">
          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-gold-200/30 blur-3xl" />
          <p className="eyebrow">The Topayinks Circle</p>
          <h2 className="mt-3 font-display text-4xl font-medium text-charcoal sm:text-5xl">Stay in the know.</h2>
          <p className="mx-auto mt-3 max-w-lg text-sm text-charcoal-muted">
            Receive private offers, seasonal rates, and first access to new residences. No noise — just the good things.
          </p>
          <form onSubmit={subscribe} className="mx-auto mt-7 flex max-w-lg flex-col gap-3 sm:flex-row">
            <input type="email" required className="field !rounded-2xl" placeholder="Your email address" value={email} onChange={(e) => setEmail(e.target.value)} />
            <button disabled={subscribing} className="btn btn-primary shrink-0 !rounded-2xl !px-7">
              {subscribing ? 'Subscribing…' : 'Subscribe'} <Check className="h-4 w-4" />
            </button>
          </form>
        </GlassCard>
      </section>
    </main>
  )
}
