export const naira = (amount: number | string | undefined | null) =>
  `₦${Number(amount || 0).toLocaleString('en-NG', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`

export const todayISO = () => new Date().toISOString().slice(0, 10)

export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00`)
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

export function nightsBetween(a: string, b: string): number {
  if (!a || !b) return 0
  const diff = new Date(`${b}T12:00:00`).getTime() - new Date(`${a}T12:00:00`).getTime()
  return Math.max(0, Math.round(diff / 86400000))
}

export function formatDate(iso: string, opts?: Intl.DateTimeFormatOptions): string {
  if (!iso) return '—'
  const date = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleDateString('en-GB', opts || { day: 'numeric', month: 'short', year: 'numeric' })
}

export function formatDateTime(iso: string): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export const AMENITY_LABELS: Record<string, string> = {
  wifi: 'Free Wi-Fi',
  pool: 'Swimming Pool',
  kitchen: 'Equipped Kitchen',
  air_conditioning: 'Air Conditioning',
  smart_tv: 'Smart TV',
  security: '24/7 Security',
  parking: 'Parking',
  housekeeping: 'Housekeeping',
  laundry: 'Laundry',
  gym: 'Fitness Studio',
  workspace: 'Workspace',
  balcony: 'Balcony',
}

export const STATUS_STYLES: Record<string, string> = {
  pending: 'bg-gold-100 text-gold-600 border-gold-200',
  awaiting_payment: 'bg-amber-50 text-amber-800 border-amber-200',
  confirmed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  checked_in: 'bg-sky-50 text-sky-800 border-sky-200',
  checked_out: 'bg-stone-100 text-stone-700 border-stone-200',
  cancelled: 'bg-burgundy-50 text-burgundy-700 border-burgundy-100',
  refunded: 'bg-purple-50 text-purple-800 border-purple-200',
  expired: 'bg-stone-100 text-stone-600 border-stone-200',
  paid: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  failed: 'bg-red-50 text-red-800 border-red-200',
}

export const statusLabel = (status: string) => (status || '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())

export function whatsappLink(phone: string, message: string): string {
  const clean = (phone || '').replace(/\D/g, '')
  return `https://wa.me/${clean}?text=${encodeURIComponent(message)}`
}

export function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}
