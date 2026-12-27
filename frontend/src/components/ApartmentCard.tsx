import { Link } from 'react-router-dom'
import { BedDouble, Users, MapPin, Bath, Star, ArrowUpRight, CalendarCheck } from 'lucide-react'
import type { Apartment } from '../lib/types'
import { AMENITY_LABELS, addDays, naira, todayISO } from '../lib/utils'
import { Icon } from './Icons'

export default function ApartmentCard({ apartment, dates, bookable = false }: {
  apartment: Apartment
  dates?: { check_in: string; check_out: string; guests?: number }
  bookable?: boolean
}) {
  const params = new URLSearchParams({
    check_in: dates?.check_in || addDays(todayISO(), 1),
    check_out: dates?.check_out || addDays(todayISO(), 3),
    guests: String(dates?.guests || 2),
  })
  if (bookable) params.set('book', '1')
  const href = `/apartments/${apartment.id}?${params.toString()}`
  const available = apartment.available_for_dates !== false

  return (
    <article className="glass rounded-[26px] p-3 transition-all duration-300 hover:-translate-y-1 hover:shadow-glass-lg">
      <Link to={href} className="group relative block overflow-hidden rounded-[20px] bg-ivory-200">
        <img src={apartment.images?.[0] || '/images/room-one-a.jpg'} alt={`${apartment.name} apartment interior`}
          loading="lazy" className="aspect-[4/3] w-full object-cover transition-transform duration-700 group-hover:scale-105" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-burgundy-900/55 via-transparent to-transparent" />
        <div className="absolute left-3 top-3 flex flex-wrap gap-2">
          <span className="badge border border-white/40 bg-white/85 text-burgundy-700 backdrop-blur-md">
            {apartment.bedrooms === 1 ? 'One Bedroom' : 'Two Bedroom'}
          </span>
          {!available && <span className="badge border border-burgundy-200 bg-burgundy-50 text-burgundy-700">Booked for dates</span>}
        </div>
        <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-full border border-white/30 bg-burgundy-900/45 px-3 py-1 text-[11px] text-ivory-50 backdrop-blur-md">
          <Star className="h-3 w-3 fill-gold-300 text-gold-300" /> {(apartment.rating_avg ?? 4.9).toFixed(1)}
          <span className="opacity-70">· {apartment.review_count ?? 3} reviews</span>
        </div>
      </Link>

      <div className="px-2 pb-2 pt-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <Link to={href} className="font-display text-[28px] font-semibold leading-none text-charcoal transition hover:text-burgundy-700">
              {apartment.name}
            </Link>
            <p className="mt-2 flex items-center gap-1.5 text-xs text-charcoal-muted">
              <MapPin className="h-3.5 w-3.5 text-gold-600" /> {apartment.floor_label}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-charcoal-soft">From</p>
            <p className="font-display text-2xl font-semibold text-burgundy-700">{naira(apartment.base_price)}</p>
            <p className="text-[11px] text-charcoal-soft">per night</p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3 border-y border-white/70 py-3 text-xs text-charcoal-muted">
          <span className="inline-flex items-center gap-1.5"><BedDouble className="h-4 w-4 text-gold-600" /> {apartment.bedrooms} Bedroom{apartment.bedrooms > 1 ? 's' : ''}</span>
          <span className="inline-flex items-center gap-1.5"><Bath className="h-4 w-4 text-gold-600" /> {apartment.bathrooms} Bath{apartment.bathrooms > 1 ? 's' : ''}</span>
          <span className="inline-flex items-center gap-1.5"><Users className="h-4 w-4 text-gold-600" /> Up to {apartment.max_guests} Guests</span>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {(apartment.amenities || []).slice(0, 5).map((a) => (
            <span key={a} className="chip !px-2.5 !py-1 !text-[11px]">
              <Icon name={a} className="h-3.5 w-3.5 text-gold-600" /> {AMENITY_LABELS[a] || a}
            </span>
          ))}
          {(apartment.amenities || []).length > 5 && <span className="chip !px-2.5 !py-1 !text-[11px]">+{(apartment.amenities || []).length - 5} more</span>}
        </div>

        <div className={`mt-5 grid gap-2.5 ${bookable ? 'grid-cols-2' : 'grid-cols-1'}`}>
          <Link to={href} className="btn btn-outline !py-2.5 !text-xs">View Details <ArrowUpRight className="h-3.5 w-3.5" /></Link>
          {bookable && (
            <Link to={href} className={`btn !py-2.5 !text-xs ${available ? 'btn-primary' : 'btn-glass'}`}>
              <CalendarCheck className="h-3.5 w-3.5" /> {available ? 'Book Now' : 'View Dates'}
            </Link>
          )}
        </div>
      </div>
    </article>
  )
}
