import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'

export type Opt = { value: string; label: string }

export default function GlassSelect({
  value, onChange, options, placeholder = 'Select', className = '', name,
}: {
  value: string
  onChange: (v: string) => void
  options: Opt[]
  placeholder?: string
  className?: string
  name?: string
}) {
  const [open, setOpen] = useState(false)
  const [hoverIndex, setHoverIndex] = useState<number>(-1)
  const [hl, setHl] = useState({ top: 0, height: 0, show: false })
  const ref = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const selected = options.find((o) => o.value === value)

  useEffect(() => {
    const onDoc = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  useEffect(() => {
    if (!open) return
    const idx = options.findIndex((o) => o.value === value)
    setHoverIndex(idx >= 0 ? idx : 0)
  }, [open, options, value])

  const moveHighlight = (el: HTMLElement | null) => {
    if (!el || !listRef.current) return
    const listRect = listRef.current.getBoundingClientRect()
    const r = el.getBoundingClientRect()
    setHl({ top: r.top - listRect.top + listRef.current.scrollTop, height: r.height, show: true })
  }

  return (
    <div ref={ref} className={`relative ${className}`}>
      {name && <input type="hidden" name={name} value={value} />}
      <button type="button" onClick={() => setOpen((v) => !v)}
        className={`field flex w-full items-center justify-between gap-3 text-left !pr-3 ${open ? '!border-gold-400 ring-2 ring-gold-200/60 dark:!border-gold-400/60' : ''}`}
        aria-haspopup="listbox" aria-expanded={open}>
        <span className={`text-sm font-semibold ${selected ? 'text-charcoal' : 'text-charcoal-muted'}`}>{selected?.label || placeholder}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-burgundy-700 dark:text-gold-300 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div ref={listRef}
          className="no-scrollbar relative z-[20] mt-2 max-h-64 w-full overflow-auto rounded-[22px] border border-gold-200/60 bg-white p-1.5 shadow-glass-lg ring-1 ring-black/[0.03] dark:border-white/10 dark:bg-[#241b1e]"
          role="listbox" onMouseLeave={() => setHl((h) => ({ ...h, show: false }))}>
          {/* moving highlight */}
          <div aria-hidden="true"
            className="pointer-events-none absolute left-1.5 right-1.5 rounded-2xl bg-burgundy-700/10 ring-1 ring-burgundy-700/10 transition-all duration-150 ease-out dark:bg-gold-300/12 dark:ring-gold-300/20"
            style={{ top: hl.top, height: hl.height, opacity: hl.show ? 1 : 0 }} />
          {options.map((o, i) => {
            const active = o.value === value
            return (
              <button key={o.value || '__empty__'} type="button" role="option" aria-selected={active}
                onMouseEnter={(e) => { setHoverIndex(i); moveHighlight(e.currentTarget) }}
                onFocus={(e) => { setHoverIndex(i); moveHighlight(e.currentTarget) }}
                onClick={() => { onChange(o.value); setOpen(false) }}
                className={`relative z-[1] flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left text-[13px] transition-colors duration-150 ${
                  active ? 'text-[#5c1f2e] font-semibold dark:text-gold-200' : 'text-[#231f20] dark:text-[#f5efea]'
                }`}>
                <span className="font-medium">{o.label}</span>
                {active && <Check className="h-4 w-4 shrink-0 text-[#5c1f2e] dark:text-gold-300" />}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
