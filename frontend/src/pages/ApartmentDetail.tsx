import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft, BedDouble, Bath, Users, MapPin, Star, Check, ShieldCheck, Clock,
  CalendarDays, ChevronLeft, ChevronRight, X, Image as ImageIcon, Send, Lock,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { http } from '../lib/api'
import type { Apartment, Quote, Review } from '../lib/types'
import { AMENITY_LABELS, addDays, formatDate, naira, nightsBetween, todayISO } from '../lib/utils'
import { EmptyState, ErrorState, GlassCard, LoadingState, StatusBadge } from '../components/Glass'
import { Icon } from '../components/Icons'
import GlassSelect from '../components/GlassSelect'
import DatePicker from '../components/DatePicker'

export default function ApartmentDetail() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { user, site, toast } = useApp()

  const today = todayISO()
  const bookMode = params.get('book') === '1' || params.has('check_in') || params.has('check_out')
  const [checkIn, setCheckIn] = useState(params.get('check_in') || addDays(today, 1))
  const [checkOut, setCheckOut] = useState(params.get('check_out') || addDays(today, 3))
  const [guests, setGuests] = useState(Number(params.get('guests') || 2))
  const [apartment, setApartment] = useState<Apartment | null>(null)
  const [quote, setQuote] = useState<Quote | null>(null)
  const [reviews, setReviews] = useState<Review[]>([])
  const [calendar, setCalendar] = useState<{ date: string; available: boolean }[]>([])
  const [calMonth, setCalMonth] = useState(today.slice(0, 7))
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [activeImage, setActiveImage] = useState(0)
  const [lightbox, setLightbox] = useState(false)
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', comment: '' })

  useEffect(() => {
    if (!id) return
    setLoading(true)
    Promise.all([
      http.get<Apartment>(`/apartments/${id}`),
      http.get<{ items: Review[] }>(`/apartments/${id}/reviews`),
    ]).then(([apt, rev]) => {
      setApartment(apt)
      setReviews(rev.items)
      setError('')
    }).catch((e) => setError(e.message || 'Apartment not found'))
      .finally(() => setLoading(false))
  }, [id])

  useEffect(() => {
    if (!id || nightsBetween(checkIn, checkOut) < 1) return
    http.post<Quote>(`/apartments/${id}/price`, { check_in: checkIn, check_out: checkOut })
      .then(setQuote).catch(() => setQuote(null))
  }, [id, checkIn, checkOut])

  useEffect(() => {
    if (!id) return
    http.get<{ days: { date: string; available: boolean }[] }>(`/apartments/${id}/calendar?month=${calMonth}`)
      .then((r) => setCalendar(r.days)).catch(() => setCalendar([]))
  }, [id, calMonth])

  const availability = useMemo(() => {
    const blocked = calendar.filter((d) => !d.available).map((d) => d.date)
    return { available: !blocked.some((d) => d >= checkIn && d < checkOut), blocked }
  }, [calendar, checkIn, checkOut])

  const reserve = async () => {
    if (!apartment) return
    if (!user) {
      toast('Please sign in to complete your reservation.', 'info')
      navigate(`/auth?redirect=${encodeURIComponent(`/apartments/${id}?book=1&check_in=${checkIn}&check_out=${checkOut}&guests=${guests}`)}`)
      return
    }
    if (guests > apartment.max_guests) {
      toast(`${apartment.name} accommodates up to ${apartment.max_guests} guests.`, 'error')
      return
    }
    setSubmitting(true)
    try {
      const booking = await http.post<{ reference: string }>('/bookings', {
        apartment_id: apartment.id, check_in: checkIn, check_out: checkOut, guests, rooms: 1,
        guest: {
          full_name: user.full_name || '', email: user.email || '', phone: user.phone || '+2348000000000',
        },
        idempotency_key: `${user.id}:${apartment.id}:${checkIn}:${checkOut}:${Date.now()}`,
      })
      navigate(`/checkout/${booking.reference}`)
    } catch (e: any) {
      toast(e.message || 'Unable to reserve those dates', 'error')
    } finally { setSubmitting(false) }
  }

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!id) return
    try {
      await http.post(`/apartments/${id}/reviews`, { ...reviewForm, guest_name: user?.full_name || 'Guest' })
      const res = await http.get<{ items: Review[] }>(`/apartments/${id}/reviews`)
      setReviews(res.items)
      setReviewForm({ rating: 5, title: '', comment: '' })
      toast('Thank you for sharing your experience.', 'success')
    } catch (err: any) {
      toast(err.message || 'Could not submit your review', 'error')
    }
  }

  if (loading) return <LoadingState text="Preparing your residence…" />
  if (error || !apartment) return <div className="mx-auto max-w-3xl px-4 py-20"><ErrorState message={error || 'Apartment not found'} retry={() => navigate('/apartments')} /></div>

  const images = apartment.images?.length ? apartment.images : ['/images/room-one-a.jpg']
  const shiftMonth = (delta: number) => {
    const [y, m] = calMonth.split('-').map(Number)
    const d = new Date(y, m - 1 + delta, 1)
    setCalMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
  }
  const [calYear, calMon] = calMonth.split('-').map(Number)
  const firstWeekday = new Date(calYear, calMon - 1, 1).getDay()
  const daysInMonth = new Date(calYear, calMon, 0).getDate()

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <Link to="/apartments" className="mb-5 inline-flex items-center gap-2 text-xs font-semibold text-burgundy-700 hover:underline">
        <ArrowLeft className="h-4 w-4" /> All Residences
      </Link>

      {/* Header */}
      <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="eyebrow">{apartment.bedrooms === 1 ? 'One-Bedroom Residence' : 'Two-Bedroom Residence'} · {apartment.floor_label}</p>
          <h1 className="mt-2 font-display text-5xl font-medium leading-none text-charcoal sm:text-6xl">{apartment.name}</h1>
          <p className="mt-3 flex flex-wrap items-center gap-4 text-sm text-charcoal-muted">
            <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4 text-burgundy-700 dark:text-gold-400" /> {apartment.location}</span>
            <span className="inline-flex items-center gap-1.5"><Star className="h-4 w-4 fill-gold-400 text-gold-400" /> {(apartment.rating_avg ?? 4.9).toFixed(1)} · {reviews.length} reviews</span>
          </p>
        </div>
        <div className="text-left md:text-right">
          <p className="text-[11px] uppercase tracking-[0.18em] text-charcoal-soft">Nightly rate from</p>
          <p className="font-display text-4xl font-semibold text-burgundy-700">{naira(apartment.base_price)}</p>
        </div>
      </div>

      {/* Gallery: swipeable on mobile, grid on desktop */}
      <div className="grid gap-3 lg:grid-cols-[1.5fr_1fr]">
        <button type="button" onClick={() => setLightbox(true)} className="group relative overflow-hidden rounded-[26px] text-left">
          <img src={images[activeImage]} alt={`${apartment.name} interior view ${activeImage + 1}`}
            className="aspect-[16/11] w-full object-cover transition duration-700 group-hover:scale-[1.03]" />
          <span className="glass absolute bottom-4 right-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-charcoal">
            <ImageIcon className="h-3.5 w-3.5" /> View gallery
          </span>
        </button>
        <div className="flex gap-3 overflow-x-auto pb-1 no-scrollbar snap-x lg:grid lg:grid-cols-2 lg:overflow-visible">
          {images.slice(1, 5).map((src, i) => (
            <button key={src + i} type="button" onClick={() => { setActiveImage(i + 1); setLightbox(true) }}
              className="relative shrink-0 snap-center overflow-hidden rounded-[20px] lg:aspect-auto">
              <img src={src} alt={`${apartment.name} photo ${i + 2}`} loading="lazy"
                className="h-36 w-52 object-cover transition duration-500 hover:scale-105 lg:h-full lg:w-full" />
            </button>
          ))}
        </div>
      </div>

      {/* Mobile gallery thumb dots */}
      <div className="mt-3 flex gap-2 overflow-x-auto pb-1 no-scrollbar lg:hidden">
        {images.map((src, i) => (
          <button key={src + i} onClick={() => setActiveImage(i)}
            className={`h-14 w-20 shrink-0 overflow-hidden rounded-xl border-2 transition ${activeImage === i ? 'border-burgundy-700' : 'border-transparent opacity-70'}`}>
            <img src={src} alt="" className="h-full w-full object-cover" />
          </button>
        ))}
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_380px] lg:items-start">
        <div className="space-y-8">
          {/* Specs */}
          <GlassCard className="grid grid-cols-2 gap-4 p-6 sm:grid-cols-4">
            {[
              { icon: BedDouble, label: 'Bedrooms', value: apartment.bedrooms },
              { icon: Bath, label: 'Bathrooms', value: apartment.bathrooms },
              { icon: Users, label: 'Max Guests', value: apartment.max_guests },
              { icon: Clock, label: 'Check-in', value: apartment.check_in_time },
            ].map((spec) => (
              <div key={spec.label} className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-burgundy-50 text-burgundy-700">
                  <spec.icon className="h-5 w-5" strokeWidth={1.6} />
                </div>
                <div><p className="text-[10px] uppercase tracking-wider text-charcoal-soft">{spec.label}</p><p className="text-sm font-semibold text-charcoal">{spec.value}</p></div>
              </div>
            ))}
          </GlassCard>

          <GlassCard className="p-7 sm:p-9">
            <p className="eyebrow">About this residence</p>
            <h2 className="mt-2 font-display text-3xl font-medium text-charcoal">A space to truly settle in.</h2>
            <p className="mt-4 text-[15px] leading-[1.8] text-charcoal-muted">{apartment.description}</p>
            <div className="mt-6 flex flex-wrap gap-2">
              {(apartment.highlights || []).map((h) => (
                <span key={h} className="chip"><Check className="h-3.5 w-3.5 text-burgundy-700 dark:text-gold-400" /> {h}</span>
              ))}
            </div>
          </GlassCard>

          <GlassCard className="p-7 sm:p-9">
            <p className="eyebrow">Amenities</p>
            <h2 className="mt-2 font-display text-3xl font-medium text-charcoal">Included in your stay</h2>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {(apartment.amenities || []).map((a) => (
                <div key={a} className="flex items-center gap-3 rounded-2xl border border-white/70 bg-white/50 px-4 py-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gold-100 text-gold-600"><Icon name={a} className="h-4 w-4" /></div>
                  <span className="text-sm font-medium text-charcoal">{AMENITY_LABELS[a] || a}</span>
                </div>
              ))}
            </div>
          </GlassCard>

          {/* Availability calendar */}
          <GlassCard className="p-7 sm:p-9">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><p className="eyebrow">Availability</p><h2 className="mt-2 font-display text-3xl font-medium text-charcoal">Reservation calendar</h2></div>
              <div className="flex items-center gap-2">
                <button onClick={() => shiftMonth(-1)} className="btn btn-glass !p-2.5"><ChevronLeft className="h-4 w-4" /></button>
                <span className="min-w-[120px] text-center text-sm font-semibold text-charcoal">{new Date(calYear, calMon - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</span>
                <button onClick={() => shiftMonth(1)} className="btn btn-glass !p-2.5"><ChevronRight className="h-4 w-4" /></button>
              </div>
            </div>
            <div className="mt-6 grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold uppercase tracking-wider text-charcoal-soft">
              {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => <div key={d} className="py-1">{d}</div>)}
            </div>
            <div className="mt-1 grid grid-cols-7 gap-1.5">
              {Array.from({ length: firstWeekday }, (_, i) => <div key={`pad-${i}`} />)}
              {Array.from({ length: daysInMonth }, (_, i) => {
                const iso = `${calMonth}-${String(i + 1).padStart(2, '0')}`
                const dayMap = new Map(calendar.map((d) => [d.date, d.available]))
                const avail = dayMap.has(iso) ? dayMap.get(iso) : true
                const selected = iso >= checkIn && iso < checkOut
                const past = iso < today
                return (
                  <div key={iso} title={avail ? 'Available' : 'Booked'}
                    className={`flex aspect-square items-center justify-center rounded-xl text-xs font-medium transition ${
                      selected ? 'bg-burgundy-700 text-ivory-50'
                        : !avail || past ? 'bg-burgundy-50 text-burgundy-200 line-through'
                        : 'bg-white/60 text-charcoal hover:bg-gold-100'
                    }`}>{i + 1}</div>
                )
              })}
            </div>
            <div className="mt-5 flex flex-wrap gap-4 text-[11px] text-charcoal-muted">
              <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-white/80 border border-white" /> Available</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-burgundy-700" /> Your stay</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-burgundy-100" /> Booked / past</span>
            </div>
          </GlassCard>

          {/* House rules & policies */}
          <div className="grid gap-6 sm:grid-cols-2">
            <GlassCard className="p-7">
              <p className="eyebrow">House Rules</p>
              <ul className="mt-4 space-y-2.5">
                {(apartment.house_rules || []).map((r) => (
                  <li key={r} className="flex items-start gap-2 text-sm text-charcoal-muted"><Check className="mt-0.5 h-4 w-4 shrink-0 text-burgundy-700 dark:text-gold-400" /> {r}</li>
                ))}
              </ul>
            </GlassCard>
            <GlassCard className="p-7">
              <p className="eyebrow">Check-in & Check-out</p>
              <div className="mt-4 space-y-4 text-sm text-charcoal-muted">
                <div><p className="font-semibold text-charcoal">Check-in · {apartment.check_in_time}</p><p>Present a valid photo ID at reception. Early check-in subject to availability.</p></div>
                <div><p className="font-semibold text-charcoal">Check-out · {apartment.check_out_time}</p><p>Please leave keys at reception and report any damage before departure.</p></div>
                <div><p className="font-semibold text-charcoal">Secure booking</p><p>Your dates are protected by a temporary inventory hold while you pay.</p></div>
              </div>
            </GlassCard>
          </div>

          {/* Location */}
          <GlassCard className="p-7 sm:p-9">
            <p className="eyebrow">Location</p>
            <h2 className="mt-2 font-display text-3xl font-medium text-charcoal">{apartment.floor_label}</h2>
            <p className="mt-2 text-sm text-charcoal-muted">{site?.settings.address} · {site?.settings.city}</p>
            <iframe title="Apartment location map" src={site?.settings.map_embed_url} loading="lazy"
              className="mt-5 h-[300px] w-full rounded-2xl border-0" referrerPolicy="no-referrer-when-downgrade" />
          </GlassCard>

          {/* Guest reviews */}
          <GlassCard className="p-7 sm:p-9">
            <p className="eyebrow">Guest Reviews</p>
            <h2 className="mt-2 font-display text-3xl font-medium text-charcoal">What guests say</h2>
            {reviews.length ? (
              <div className="mt-6 space-y-4">
                {reviews.map((r) => (
                  <div key={r.id} className="rounded-2xl border border-white/70 bg-white/50 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-burgundy-700 text-xs font-semibold text-ivory-50">{r.name[0]}</span>
                        <div><p className="text-sm font-semibold text-charcoal">{r.name}</p><p className="text-[11px] text-charcoal-soft">{formatDate(r.date)}</p></div>
                      </div>
                      <div className="flex gap-0.5">{Array.from({ length: r.rating }, (_, i) => <Star key={i} className="h-3.5 w-3.5 fill-gold-400 text-gold-400" />)}</div>
                    </div>
                    {r.title && <p className="mt-3 text-sm font-semibold text-charcoal">{r.title}</p>}
                    <p className="mt-1 text-sm text-charcoal-muted">{r.comment}</p>
                  </div>
                ))}
              </div>
            ) : <p className="mt-4 text-sm text-charcoal-muted">Be the first to share your experience at this residence.</p>}

            {user && (
              <form onSubmit={submitReview} className="mt-7 rounded-2xl border border-white/70 bg-white/40 p-5">
                <p className="text-sm font-semibold text-charcoal">Leave a verified review</p>
                <p className="mt-1 text-xs text-charcoal-soft">Available to guests with a confirmed or completed stay at {apartment.name}.</p>
                <div className="mt-4 flex items-center gap-2">
                  <span className="text-xs font-medium text-charcoal-muted">Rating</span>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button type="button" key={n} onClick={() => setReviewForm((f) => ({ ...f, rating: n }))}>
                      <Star className={`h-5 w-5 ${n <= reviewForm.rating ? 'fill-gold-400 text-gold-400' : 'text-charcoal-soft/40'}`} />
                    </button>
                  ))}
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <input className="field" placeholder="Review title" required minLength={2} value={reviewForm.title}
                    onChange={(e) => setReviewForm((f) => ({ ...f, title: e.target.value }))} />
                  <input className="field" placeholder="Your name" value={user.full_name} readOnly />
                </div>
                <textarea className="field mt-3" rows={3} placeholder="Share the details of your stay…" required minLength={5}
                  value={reviewForm.comment} onChange={(e) => setReviewForm((f) => ({ ...f, comment: e.target.value }))} />
                <button className="btn btn-primary mt-3 !py-2.5 !text-xs"><Send className="h-3.5 w-3.5" /> Submit Review</button>
              </form>
            )}
          </GlassCard>
        </div>

        {/* Reservation / booking panel */}
        <aside id="reserve-panel" className="lg:sticky lg:top-24">
          {bookMode ? (
          <GlassCard strong className="p-6">
            <div className="flex items-center justify-between">
              <div><p className="text-[11px] uppercase tracking-[0.2em] text-charcoal-soft">Reserve</p>
                <p className="font-display text-3xl font-semibold text-burgundy-700">{naira(apartment.base_price)} <span className="font-sans text-xs font-normal text-charcoal-muted">/ night</span></p>
              </div>
              <span className={`badge border ${availability.available ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-burgundy-100 bg-burgundy-50 text-burgundy-700'}`}>
                {availability.available ? 'Available' : 'Booked'}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-charcoal-soft">{availability.available ? 'Available for your selected dates' : 'Selected dates are booked'}</p>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div><label className="field-label">Check-in</label>
                <DatePicker value={checkIn} min={today} onChange={(v) => { setCheckIn(v); if (v >= checkOut) setCheckOut(addDays(v, 1)) }} />
              </div>
              <div><label className="field-label">Check-out</label>
                <DatePicker value={checkOut} min={addDays(checkIn, 1)} onChange={setCheckOut} />
              </div>
            </div>
            <div className="mt-3"><label className="field-label">Guests</label>
              <GlassSelect value={String(guests)} onChange={(v) => setGuests(Number(v))}
                options={Array.from({ length: apartment.max_guests }, (_, i) => i + 1).map((n) => ({ value: String(n), label: `${n} ${n === 1 ? 'Guest' : 'Guests'}` }))} />
            </div>

            {quote && (
              <div className="mt-6 border-t border-white/80 pt-5">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-charcoal-muted">Price Breakdown</p>
                <div className="mt-3 max-h-40 space-y-2 overflow-y-auto pr-1 text-xs text-charcoal-muted">
                  {quote.lines.map((l) => (
                    <div key={l.date} className="flex justify-between"><span>{formatDate(l.date, { day: 'numeric', month: 'short' })} · {l.label}</span><span>{naira(l.amount)}</span></div>
                  ))}
                </div>
                <div className="mt-3 space-y-2 border-t border-white/70 pt-3 text-sm">
                  <div className="flex justify-between text-charcoal-muted"><span>Subtotal ({quote.nights} nights)</span><span>{naira(quote.subtotal)}</span></div>
                  {quote.discount_amount > 0 && <div className="flex justify-between text-emerald-700"><span>Long-stay saving ({quote.discount_percent}%)</span><span>-{naira(quote.discount_amount)}</span></div>}
                  <div className="flex justify-between font-semibold text-charcoal"><span>Total</span><span>{naira(quote.total)}</span></div>
                  <div className="flex justify-between rounded-xl bg-burgundy-50/80 px-3 py-2 text-burgundy-700"><span>Due now</span><span className="font-bold">{naira(quote.amount_due_now)}</span></div>
                  {quote.balance_due > 0 && <p className="text-[11px] text-charcoal-soft">Balance of {naira(quote.balance_due)} due before check-in.</p>}
                </div>
              </div>
            )}

            <button onClick={reserve} disabled={submitting || !availability.available || guests > apartment.max_guests}
              className="btn btn-primary mt-6 w-full !py-3.5">
              <Lock className="h-4 w-4" /> {submitting ? 'Holding your dates...' : 'Reserve Now'}
            </button>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-charcoal-soft">
              <ShieldCheck className="h-3.5 w-3.5 text-burgundy-700 dark:text-gold-400" /> No charge until secure payment · {site?.settings.hold_minutes || 30}-minute hold
            </p>
          </GlassCard>
          ) : (
          <GlassCard strong className="p-6">
            <p className="eyebrow">Reserve this residence</p>
            <p className="mt-3 font-display text-3xl font-semibold text-burgundy-700">{naira(apartment.base_price)} <span className="font-sans text-xs font-normal text-charcoal-muted">/ night</span></p>
            <p className="mt-3 text-sm leading-relaxed text-charcoal-muted">Ready to stay in {apartment.name}? Check availability, pick your dates, and complete your booking securely.</p>
            <Link to={`/book?check_in=${checkIn}&check_out=${checkOut}&guests=${guests}`} className="btn btn-primary mt-6 w-full !py-3.5">
              <CalendarDays className="h-4 w-4" /> Book This Residence
            </Link>
            <p className="mt-3 text-center text-[11px] text-charcoal-soft">You’ll choose dates and confirm payment on the booking page.</p>
          </GlassCard>
          )}
        </aside>
      </div>

      {/* Mobile sticky bottom CTA */}
      {bookMode ? (
        <>
          <div className="fixed inset-x-0 bottom-[76px] z-40 border-t border-white/80 bg-ivory-50/90 px-4 py-3 shadow-glass backdrop-blur-2xl lg:hidden">
            <div className="mx-auto flex max-w-md items-center justify-between gap-3">
              <div><p className="text-[10px] uppercase tracking-wider text-charcoal-soft">Total · {nightsBetween(checkIn, checkOut)} nights</p>
                <p className="font-display text-2xl font-semibold text-burgundy-700">{naira(quote?.total || apartment.base_price)}</p></div>
              <button onClick={reserve} disabled={submitting || !availability.available} className="btn btn-primary !px-6">
                {submitting ? 'Holding...' : 'Reserve Now'}
              </button>
            </div>
          </div>
          <div className="h-28 lg:hidden" />
        </>
      ) : (
        <div className="h-4 lg:hidden" />
      )}

      {/* Lightbox */}
      {lightbox && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-burgundy-950/90 p-4 backdrop-blur-xl" onClick={() => setLightbox(false)}>
          <button className="absolute right-5 top-5 rounded-full bg-white/15 p-2.5 text-ivory-50 hover:bg-white/25"><X className="h-6 w-6" /></button>
          <button className="absolute left-4 rounded-full bg-white/15 p-3 text-ivory-50 hover:bg-white/25"
            onClick={(e) => { e.stopPropagation(); setActiveImage((i) => (i - 1 + images.length) % images.length) }}><ChevronLeft className="h-6 w-6" /></button>
          <img src={images[activeImage]} alt={`${apartment.name} gallery`} onClick={(e) => e.stopPropagation()}
            className="max-h-[82vh] max-w-full rounded-2xl object-contain shadow-glass-dark" />
          <button className="absolute right-4 rounded-full bg-white/15 p-3 text-ivory-50 hover:bg-white/25"
            onClick={(e) => { e.stopPropagation(); setActiveImage((i) => (i + 1) % images.length) }}><ChevronRight className="h-6 w-6" /></button>
          <div className="absolute bottom-6 flex gap-2">
            {images.map((src, i) => (
              <button key={src + i} onClick={(e) => { e.stopPropagation(); setActiveImage(i) }}
                className={`h-2.5 rounded-full transition-all ${i === activeImage ? 'w-8 bg-gold-300' : 'w-2.5 bg-white/40'}`} />
            ))}
          </div>
        </div>
      )}
    </main>
  )
}

