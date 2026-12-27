import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { SlidersHorizontal, X, Search, ChevronDown } from 'lucide-react'
import { http } from '../lib/api'
import type { Apartment } from '../lib/types'
import { AMENITY_LABELS, addDays, naira, todayISO } from '../lib/utils'
import { EmptyState, ErrorState, GlassCard, LoadingState } from '../components/Glass'
import ApartmentCard from '../components/ApartmentCard'
import BookingSearchPanel from '../components/BookingSearchPanel'
import { Icon } from '../components/Icons'
import GlassSelect from '../components/GlassSelect'

export default function Apartments({ mode = 'browse' }: { mode?: 'browse' | 'book' }) {
  const [params, setParams] = useSearchParams()
  const [items, setItems] = useState<Apartment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showFilters, setShowFilters] = useState(false)

  const [q, setQ] = useState(params.get('q') || '')
  const [category, setCategory] = useState(params.get('category') || '')
  const [location, setLocation] = useState('')
  const [bedrooms, setBedrooms] = useState(params.get('bedrooms') || params.get('rooms') || '')
  const [maxPrice, setMaxPrice] = useState('')
  const [minGuests, setMinGuests] = useState(params.get('guests') || '')
  const [amenities, setAmenities] = useState<string[]>([])
  const checkIn = params.get('check_in') || ''
  const checkOut = params.get('check_out') || ''
  const guests = Number(params.get('guests') || 2)
  const rooms = Number(params.get('rooms') || 1)
  const dates = checkIn && checkOut ? { check_in: checkIn, check_out: checkOut, guests } : undefined
  const [availableOnly, setAvailableOnly] = useState(Boolean(checkIn && checkOut))
  const [sort, setSort] = useState('popularity')

  useEffect(() => {
    if (checkIn && checkOut) setAvailableOnly(true)
  }, [checkIn, checkOut])

  useEffect(() => {
    const g = params.get('guests')
    if (g) setMinGuests(g)
  }, [params.get('guests')])

  useEffect(() => {
    const r = params.get('rooms')
    if (r) setBedrooms(r)
  }, [params.get('rooms')])

  const fetchApartments = async () => {
    setLoading(true)
    setError('')
    try {
      const query = new URLSearchParams()
      if (q) query.set('q', q)
      if (category) query.set('category', category)
      if (location) query.set('location', location)
      const bedroomsVal = bedrooms || params.get('rooms') || ''
      if (bedroomsVal) query.set('bedrooms', bedroomsVal)
      if (maxPrice) query.set('max_price', maxPrice)
      if (minGuests) query.set('min_guests', minGuests)
      if (amenities.length) query.set('amenities', amenities.join(','))
      if (checkIn && checkOut) { query.set('check_in', checkIn); query.set('check_out', checkOut) }
      if (availableOnly) query.set('available_only', 'true')
      query.set('sort', sort)
      const res = await http.get<{ items: Apartment[] }>(`/apartments?${query.toString()}`)
      setItems(res.items)
    } catch (e: any) {
      setError(e.message || 'Unable to load apartments')
    } finally { setLoading(false) }
  }

  useEffect(() => { fetchApartments() }, [q, category, location, bedrooms, maxPrice, minGuests, amenities.join(','), availableOnly, sort, checkIn, checkOut])

  const reset = () => {
    setQ(''); setCategory(''); setLocation(''); setBedrooms(''); setMaxPrice('')
    setMinGuests(''); setAmenities([]); setAvailableOnly(false); setSort('popularity')
    setParams({})
  }

  const toggleAmenity = (a: string) => setAmenities((prev) => prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a])

  const filterControls = (
    <div className="space-y-5">
      <div>
        <label className="field-label">Search by name or designation</label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal-soft" />
          <input className="field !pl-10" placeholder="e.g. Paris, Ground Floor" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      <div>
        <label className="field-label">Collection</label>
        <GlassSelect value={category} onChange={setCategory} options={[
          { value: '', label: 'All Residences' },
          { value: 'one_bedroom', label: 'One-Bedroom Collection' },
          { value: 'two_bedroom', label: 'Two-Bedroom Collection' },
        ]} />
      </div>
      <div>
        <label className="field-label">Floor / Location</label>
        <GlassSelect value={location} onChange={setLocation} options={[
          { value: '', label: 'Any floor' },
          { value: 'Ground Floor', label: 'Ground Floor' },
          { value: 'First Floor', label: 'First Floor' },
          { value: 'Second Floor', label: 'Second Floor' },
        ]} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="field-label">Bedrooms</label>
          <GlassSelect value={bedrooms} onChange={setBedrooms} options={[
            { value: '', label: 'Any' }, { value: '1', label: '1 Bedroom' }, { value: '2', label: '2 Bedrooms' },
          ]} />
        </div>
        <div>
          <label className="field-label">Guests</label>
          <GlassSelect value={minGuests} onChange={setMinGuests} options={[
            { value: '', label: 'Any' }, { value: '1', label: '1+' }, { value: '2', label: '2+' }, { value: '3', label: '3+' }, { value: '4', label: '4+' },
          ]} />
        </div>
      </div>
      <div>
        <label className="field-label">Max nightly rate</label>
        <GlassSelect value={maxPrice} onChange={setMaxPrice} options={[
          { value: '', label: 'Any price' },
          { value: '120000', label: `Up to ${naira(120000)}` },
          { value: '170000', label: `Up to ${naira(170000)}` },
          { value: '200000', label: `Up to ${naira(200000)}` },
        ]} />
      </div>
      <div>
        <label className="field-label">Amenities</label>
        <div className="flex flex-wrap gap-1.5">
          {['wifi', 'kitchen', 'pool', 'parking', 'smart_tv', 'air_conditioning', 'laundry', 'gym'].map((a) => (
            <button key={a} type="button" onClick={() => toggleAmenity(a)}
              className={`chip cursor-pointer transition ${amenities.includes(a) ? '!border-burgundy-700/30 !bg-burgundy-700 !text-ivory-50' : 'hover:border-gold-400'}`}>
              <Icon name={a} className="h-3.5 w-3.5" /> {AMENITY_LABELS[a]}
            </button>
          ))}
        </div>
      </div>
      <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-white/80 bg-white/60 px-4 py-3 text-sm">
        <span className="font-medium text-charcoal">Available for my dates</span>
        <input type="checkbox" className="h-4 w-4 accent-burgundy-700" checked={availableOnly} onChange={(e) => setAvailableOnly(e.target.checked)} />
      </label>
      <button onClick={reset} className="btn btn-outline w-full !py-2.5 !text-xs">Reset all filters</button>
    </div>
  )

  return (
    <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8 max-w-3xl">
        <p className="eyebrow">{mode === 'book' ? 'Book Your Stay' : 'Our Residences'}</p>
        <h1 className="mt-3 font-display text-5xl font-medium tracking-tight text-charcoal sm:text-6xl">
          {mode === 'book' ? 'Check availability.' : 'Find your space.'}
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-charcoal-muted">
          {mode === 'book'
            ? 'Choose your dates, guests, and rooms — then reserve the residence that fits your stay perfectly.'
            : 'Eleven individually named residences across three floors. Explore each space, view photos and details, and find the one that feels like yours.'}
        </p>
      </div>

      {mode === 'book' && (
        <div className="mb-8">
          <BookingSearchPanel compact initial={{ check_in: checkIn || addDays(todayISO(), 1), check_out: checkOut || addDays(todayISO(), 3), guests, rooms }} />
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[290px_1fr]">
        <aside className="hidden lg:block">
          <GlassCard className="sticky top-24 p-6">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="font-display text-2xl font-semibold text-charcoal">Refine</h2>
              <SlidersHorizontal className="h-4 w-4 text-gold-600" />
            </div>
            {filterControls}
          </GlassCard>
        </aside>

        <div>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button onClick={() => setShowFilters((v) => !v)} className="btn btn-glass !py-2.5 !text-xs lg:hidden">
                <SlidersHorizontal className="h-4 w-4" /> Filters
              </button>
              <div className="text-sm text-charcoal-muted">
                <p><strong className="text-charcoal">{items.length}</strong> {items.length === 1 ? 'residence' : 'residences'}{dates ? ' available' : ''}</p>
                {dates && <p className="mt-0.5 text-[11px] text-gold-700">For {checkIn} → {checkOut} · {guests} {guests === 1 ? 'guest' : 'guests'} · {rooms} {rooms === 1 ? 'room' : 'rooms'}</p>}
              </div>
            </div>
            <div className="min-w-[180px]">
              <GlassSelect value={sort} onChange={setSort} options={[
                { value: 'popularity', label: 'Sort: Popularity' },
                { value: 'price_asc', label: 'Price: Low to High' },
                { value: 'price_desc', label: 'Price: High to Low' },
                { value: 'name_asc', label: 'Name: A-Z' },
                { value: 'rating', label: 'Guest Rating' },
              ]} />
            </div>
          </div>

          {showFilters && (
            <GlassCard className="mb-6 p-5 lg:hidden">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="font-display text-xl font-semibold">Filters</h3>
                <button onClick={() => setShowFilters(false)} className="rounded-xl p-1.5 hover:bg-white/70"><X className="h-5 w-5" /></button>
              </div>
              {filterControls}
            </GlassCard>
          )}

          {loading ? <LoadingState text="Checking our residences…" />
            : error ? <ErrorState message={error} retry={fetchApartments} />
            : items.length === 0 ? <EmptyState title={dates ? 'No residences available for these dates' : 'No residences match your filters'}
                description={dates ? `Nothing is free for ${checkIn} to ${checkOut} with your current filters. Try different dates, fewer guests, or turn off "Available for my dates".` : 'Try widening your price range, clearing amenities, or choosing different dates.'}
                action={<button onClick={reset} className="btn btn-primary">Reset filters</button>} />
            : <div className="grid gap-6 md:grid-cols-2">
                {items.map((apt) => <ApartmentCard key={apt.id} apartment={apt} dates={dates} />)}
              </div>}
        </div>
      </div>
    </main>
  )
}
