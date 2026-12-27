import { useEffect, useMemo, useRef, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'

function pad(n: number) { return String(n).padStart(2, '0') }
function toISO(d: Date) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
function parseISO(s: string) { const [y, m, d] = s.split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1) }
function startOfMonth(d: Date) { return new Date(d.getFullYear(), d.getMonth(), 1) }
function addMonths(d: Date, n: number) { return new Date(d.getFullYear(), d.getMonth() + n, 1) }
function sameDay(a: Date, b: Date) { return a.getFullYear()===b.getFullYear() && a.getMonth()===b.getMonth() && a.getDate()===b.getDate() }

const WEEK = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

export default function DatePicker({
  value, onChange, min, label, name, className = '',
}: {
  value: string
  onChange: (v: string) => void
  min?: string
  label?: string
  name?: string
  className?: string
}) {
  const selected = value ? parseISO(value) : null
  const minDate = min ? parseISO(min) : null
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<Date>(startOfMonth(selected || minDate || new Date()))
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onDoc = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  useEffect(() => { if (open && selected) setView(startOfMonth(selected)) }, [open])

  const days = useMemo(() => {
    const first = startOfMonth(view)
    const start = new Date(first)
    start.setDate(first.getDate() - first.getDay())
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start)
      d.setDate(start.getDate() + i)
      return d
    })
  }, [view])

  const monthLabel = view.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  const display = selected ? selected.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : 'Select date'

  const isDisabled = (d: Date) => {
    if (!minDate) return false
    const a = new Date(d.getFullYear(), d.getMonth(), d.getDate())
    const b = new Date(minDate.getFullYear(), minDate.getMonth(), minDate.getDate())
    return a < b
  }

  return (
    <div ref={ref} className={`relative ${className}`}>
      {name && <input type="hidden" name={name} value={value} />}
      <button type="button" onClick={() => setOpen((v) => !v)}
        className={`field flex w-full items-center justify-between gap-3 text-left !pr-3 ${open ? '!border-gold-400 ring-2 ring-gold-200/60 dark:!border-gold-400/60' : ''}`}
        aria-haspopup="dialog" aria-expanded={open}>
        <span className={`text-sm font-semibold ${selected ? 'text-charcoal' : 'text-charcoal-muted'}`}>{display}</span>
        <CalendarDays className="h-4 w-4 shrink-0 text-burgundy-700 dark:text-gold-300" />
      </button>

      {open && (
        <div className="relative z-[20] mt-2 w-full rounded-[24px] border-2 border-gold-300/60 bg-white p-3 shadow-[0_16px_40px_rgba(45,25,30,0.12)] ring-1 ring-burgundy-700/[0.06] dark:border-white/15 dark:bg-[#241b1e] sm:p-4">
          <div className="mb-3 flex items-center justify-between">
            <button type="button" onClick={() => setView((v) => addMonths(v, -1))}
              className="rounded-xl p-2 text-[#5b5355] hover:bg-burgundy-50 hover:text-burgundy-700 dark:text-[#d6ccc8] dark:hover:bg-white/10">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <p className="text-sm font-semibold text-[#231f20] dark:text-[#f5efea]">{monthLabel}</p>
            <button type="button" onClick={() => setView((v) => addMonths(v, 1))}
              className="rounded-xl p-2 text-[#5b5355] hover:bg-burgundy-50 hover:text-burgundy-700 dark:text-[#d6ccc8] dark:hover:bg-white/10">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEK.map((w) => <div key={w} className="py-1 text-[10px] font-semibold uppercase tracking-wider text-[#6a6264] dark:text-[#cfc4c0]">{w}</div>)}
            {days.map((d, i) => {
              const out = d.getMonth() !== view.getMonth()
              const disabled = isDisabled(d)
              const isSel = selected ? sameDay(d, selected) : false
              const isToday = sameDay(d, new Date())
              return (
                <button key={i} type="button" disabled={disabled}
                  onClick={() => { onChange(toISO(d)); setOpen(false) }}
                  className={`mx-auto flex h-9 w-9 items-center justify-center rounded-xl text-xs font-medium transition-all duration-150
                    ${isSel ? 'bg-burgundy-700 text-ivory-50 shadow-soft' : ''}
                    ${!isSel && isToday ? 'ring-1 ring-gold-400 text-burgundy-700' : ''}
                    ${!isSel && !isToday && !disabled ? 'text-[#231f20] hover:bg-burgundy-50 hover:text-burgundy-700 dark:text-[#f5efea] dark:hover:bg-white/10' : ''}
                    ${out && !isSel && !disabled ? 'text-[#8a8284] dark:text-[#b8aeaa]' : ''}
                    ${disabled ? 'cursor-not-allowed text-[#b5aeb0] line-through decoration-[#d4cdcf] dark:text-[#7a7274] dark:decoration-[#5a5254]' : ''}
                  `}>
                  {d.getDate()}
                </button>
              )
            })}
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-white/70 pt-3 dark:border-white/10">
            <button type="button" onClick={() => { const td = new Date(); const m = minDate && td < minDate ? minDate : td; onChange(toISO(m)); setOpen(false) }}
              className="text-[11px] font-semibold text-burgundy-700 hover:underline dark:text-gold-300">Today</button>
            <button type="button" onClick={() => setOpen(false)}
              className="text-[11px] font-semibold text-[#5b5355] hover:text-[#231f20] dark:text-[#d6ccc8]">Close</button>
          </div>
        </div>
      )}
    </div>
  )
}

