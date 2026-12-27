export interface Apartment {
  id: string
  name: string
  designation: string
  category: 'one_bedroom' | 'two_bedroom'
  floor_label: string
  location: string
  bedrooms: number
  bathrooms: number
  max_guests: number
  base_price: number
  weekend_price?: number
  seasonal_rates?: { start: string; end: string; price: number }[]
  amenities: string[]
  description: string
  highlights: string[]
  images: string[]
  house_rules: string[]
  check_in_time: string
  check_out_time: string
  active: boolean
  popularity: number
  review_count?: number
  rating_avg?: number
  reviews?: Review[]
  available_for_dates?: boolean
  unavailable_nights?: string[]
  created_at?: string
}

export interface Review {
  id: string
  name: string
  rating: number
  title?: string
  comment: string
  date: string
  apartment?: string
  apartment_id?: string
  approved?: boolean
}

export interface User {
  id: string
  uid?: string
  email: string
  full_name: string
  phone: string
  role: 'guest' | 'admin'
  status: 'active' | 'suspended'
  notification_prefs?: { email: boolean; sms: boolean; offers: boolean }
  booking_count?: number
  total_spent?: number
  created_at?: string
}

export interface PricingLine {
  date: string
  label: string
  amount: number
}

export interface Quote {
  apartment_id: string
  check_in: string
  check_out: string
  nights: number
  lines: PricingLine[]
  subtotal: number
  discount_percent: number
  discount_amount: number
  service_fee: number
  total: number
  amount_due_now: number
  balance_due: number
  payment_mode: 'full' | 'deposit'
  currency: string
}

export interface Booking {
  id: string
  reference: string
  user_id: string
  apartment_id: string
  apartment_name: string
  designation: string
  floor_label: string
  images: string[]
  check_in: string
  check_out: string
  nights: string[]
  nights_count: number
  guests: number
  rooms: number
  guest: { full_name: string; email: string; phone: string; special_requests?: string }
  pricing: Quote
  subtotal: number
  total: number
  paid_amount: number
  balance_due: number
  status: 'pending' | 'awaiting_payment' | 'confirmed' | 'checked_in' | 'checked_out' | 'cancelled' | 'refunded' | 'expired'
  payment_status: 'pending' | 'awaiting_payment' | 'paid' | 'failed' | 'refunded' | 'expired'
  payment_reference: string
  hold_expires_at: string
  check_in_time?: string
  check_out_time?: string
  cancellation_request?: { reason: string; requested_at: string; state: string }
  created_at: string
  updated_at: string
  payment?: {
    reference: string
    status: string
    amount: number
    channel?: string
    paid_at?: string
    receipt_number?: string
  }
}

export interface PaymentRecord {
  id: string
  reference: string
  booking_id: string
  booking_reference: string
  amount: number
  amount_kobo: number
  currency: string
  status: string
  channel?: string
  payment_type?: string
  provider?: string
  receipt_number?: string
  paid_at?: string
  created_at: string
}

export interface SiteContent {
  id?: string
  hero: { eyebrow: string; title: string; subtitle: string; image: string; cta_label: string }
  about: { eyebrow: string; title: string; body: string; image: string; stats: { value: string; label: string }[] }
  experience: { eyebrow: string; title: string; body: string; image: string; secondary_image: string }
  why_choose_us: { icon: string; title: string; text: string }[]
  amenities: { icon: string; name: string; description: string }[]
  testimonials: { name: string; rating: number; date: string; apartment: string; comment: string }[]
  offers: { id: string; tag: string; title: string; description: string; code: string; discount_percent: number; active: boolean; image: string }[]
  faqs: { q: string; a: string }[]
  policies: { booking: string; privacy: string; terms: string }
}

export interface SiteSettings {
  brand_name: string
  brand_tagline: string
  brand_motto: string
  currency: string
  address: string
  city: string
  support_phone: string
  whatsapp_phone: string
  support_email: string
  check_in_time: string
  check_out_time: string
  map_embed_url: string
  map_lat: number
  map_lng: number
  nearby_attractions: { name: string; distance: string }[]
  payment_mode: 'full' | 'deposit'
  deposit_percent: number
  hold_minutes: number
}

export interface PublicPayload {
  content: SiteContent
  settings: SiteSettings
  config: {
    app_name: string
    environment: string
    firebase_auth_enabled: boolean
    firebase_config: Record<string, string> | null
    payments_live: boolean
    payment_mode: string
    deposit_percent: number
    hold_minutes: number
  }
}
