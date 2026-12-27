import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarDays, Users, DoorOpen, Search, ArrowRight } from 'lucide-react'
import { addDays, nightsBetween, todayISO } from '../lib/utils'
import GlassSelect from './GlassSelect'
import DatePicker from './DatePicker'

export default function BookingSearchPanel({ compact = false, initial }: {
  compact?: boolean
  initial?: { check_in?: string; check_out?: string; guests?: number; rooms?: number }
}) {
  const today = todayISO()
  const navigate = useNavigate()
  const [checkIn, setCheckIn] = useState(initial?.check_in || addDays(today, 1))
  const [checkOut, setCheckOut] = useState(initial?.check_out || addDays(today, 3))
  const [guests, setGuests] = useState(initial?.guests || 2)
  const [rooms, setRooms] = useState(initial?.rooms || 1)
  const [error, setError] = useState('')

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!checkIn || !checkOut || nightsBetween(checkIn, checkOut) < 1) {
      setError('Check-out must be after check-in.')
      return
    }
    setError('')
    const p = new URLSearchParams({ check_in: checkIn, check_out: checkOut, guests: String(guests), rooms: String(rooms), bedrooms: String(rooms) })
    navigate(`/book?${p.toString()}`)
  }

  return (
    <form onSubmit={submit} className={`glass-strong relative z-30 rounded-[28px] p-4 sm:p-5 ${compact ? '' : 'shadow-glass-lg'}`}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_0.8fr_0.8fr_auto] lg:items-end">
        <div>
          <label className="field-label flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5 text-burgundy-700 dark:text-gold-400" /> Check-in</label>
          <DatePicker value={checkIn} min={today} onChange={(v) => {
            setCheckIn(v)
            if (v >= checkOut) setCheckOut(addDays(v, 1))
          }} />
        </div>
        <div>
          <label className="field-label flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5 text-burgundy-700 dark:text-gold-400" /> Check-out</label>
          <DatePicker value={checkOut} min={addDays(checkIn, 1)} onChange={setCheckOut} />
        </div>
        <div>
          <label className="field-label flex items-center gap-1.5"><Users className="h-3.5 w-3.5 text-burgundy-700 dark:text-gold-400" /> Guests</label>
          <GlassSelect value={String(guests)} onChange={(v) => setGuests(Number(v))}
            options={Array.from({ length: 8 }, (_, i) => i + 1).map((n) => ({ value: String(n), label: `${n} ${n === 1 ? 'Guest' : 'Guests'}` }))} />
        </div>
        <div>
          <label className="field-label flex items-center gap-1.5"><DoorOpen className="h-3.5 w-3.5 text-burgundy-700 dark:text-gold-400" /> Rooms</label>
          <GlassSelect value={String(rooms)} onChange={(v) => setRooms(Number(v))}
            options={[1, 2, 3, 4].map((n) => ({ value: String(n), label: `${n} ${n === 1 ? 'Room' : 'Rooms'}` }))} />
        </div>
        <button type="submit" className="btn btn-primary h-[46px] w-full whitespace-nowrap lg:w-auto">
          <Search className="h-4 w-4" /> Search Availability <ArrowRight className="hidden h-4 w-4 sm:block" />
        </button>
      </div>
      {error && <p className="mt-3 text-xs font-medium text-burgundy-700">{error}</p>}
      {!compact && (
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 px-1 text-[11px] text-charcoal-soft">
          <span>{nightsBetween(checkIn, checkOut)} {nightsBetween(checkIn, checkOut) === 1 ? 'night' : 'nights'} selected</span>
          <span>·</span>
          <span>Best rate guaranteed on direct booking</span>
          <span>·</span>
          <span>Secure Paystack checkout</span>
        </div>
      )}
    </form>
  )
}

