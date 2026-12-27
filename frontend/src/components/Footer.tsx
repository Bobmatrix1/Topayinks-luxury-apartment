import { Link } from 'react-router-dom'
import { Mail, Phone, MapPin, MessageCircle, ArrowUpRight } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { BrandMark } from './Icons'
import { whatsappLink } from '../lib/utils'

export default function Footer() {
  const { site } = useApp()
  const s = site?.settings
  return (
    <footer className="relative mt-24 border-t border-white/80 bg-burgundy-900 text-ivory-100">
      <div className="pointer-events-none absolute inset-0 opacity-30"
        style={{ backgroundImage: 'radial-gradient(ellipse 50% 60% at 85% 10%, rgba(197,164,109,0.35), transparent 70%)' }} />
      <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-12 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-3">
              <BrandMark className="h-11 w-11" />
              <div>
                <div className="font-blackletter text-4xl font-normal text-ivory-50">Topayinks</div>
                <div className="text-[10px] uppercase tracking-[0.3em] text-gold-300">Luxury Apartments</div>
              </div>
            </div>
            <p className="mt-5 max-w-xs text-sm leading-relaxed text-ivory-200/70">
              {s?.brand_motto || 'A higher quality of living'}. Eleven individually designed serviced residences
              crafted for comfort, privacy, and effortless stays.
            </p>
            <div className="mt-6 flex gap-2">
              {[
                { label: 'Instagram', href: 'https://instagram.com', bg: 'bg-gradient-to-br from-[#f9ce34] via-[#ee2a7b] to-[#6228d7]', icon: (<svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true"><path d="M7 2C4.24 2 2 4.24 2 7v10c0 2.76 2.24 5 5 5h10c2.76 0 5-2.24 5-5V7c0-2.76-2.24-5-5-5H7zm0 2h10c1.66 0 3 1.34 3 3v10c0 1.66-1.34 3-3 3H7c-1.66 0-3-1.34-3-3V7c0-1.66 1.34-3 3-3zm11 1.5a1 1 0 100 2 1 1 0 000-2zM12 7a5 5 0 100 10 5 5 0 000-10zm0 2a3 3 0 110 6 3 3 0 010-6z"/></svg>) },
                { label: 'Facebook', href: 'https://facebook.com', bg: 'bg-[#1877F2]', icon: (<svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true"><path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.91h2.54V9.85c0-2.52 1.49-3.92 3.78-3.92 1.1 0 2.24.2 2.24.2v2.47H15.2c-1.24 0-1.63.78-1.63 1.58v1.88h2.78l-.44 2.91h-2.34V20A10 10 0 0022 12.06z"/></svg>) },
                { label: 'X', href: 'https://x.com', bg: 'bg-[#111111]', icon: (<svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>) },
              ].map((social) => (
                <a key={social.label} href={social.href} target="_blank" rel="noopener noreferrer" aria-label={social.label}
                  className={`flex h-9 w-9 items-center justify-center rounded-xl text-white transition hover:-translate-y-0.5 hover:shadow-md ${social.bg}`}>
                  {social.icon}
                </a>
              ))}
              <a href={whatsappLink(s?.whatsapp_phone || '', 'Hello Topayinks, I would like to enquire about a stay.')}
                target="_blank" rel="noopener noreferrer" aria-label="WhatsApp"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#25D366] text-white transition hover:-translate-y-0.5 hover:shadow-md">
                <svg viewBox="0 0 32 32" className="h-[18px] w-[18px] fill-current" aria-hidden="true"><path d="M16.02 5.32c-5.87 0-10.64 4.77-10.64 10.64 0 1.87.49 3.7 1.43 5.31L5.3 26.68l5.56-1.46a10.6 10.6 0 005.16 1.32h.01c5.86 0 10.63-4.77 10.63-10.64 0-2.84-1.1-5.52-3.12-7.53a10.56 10.56 0 00-7.52-3.05zm0 19.43c-1.62 0-3.2-.43-4.59-1.25l-.33-.2-3.3.87.88-3.22-.21-.34a8.82 8.82 0 01-1.36-4.65c0-4.89 3.98-8.87 8.88-8.87 2.37 0 4.6.92 6.28 2.6a8.8 8.8 0 012.6 6.28c0 4.89-3.98 8.88-8.85 8.88zm4.87-6.64c-.27-.13-1.58-.78-1.83-.87-.25-.09-.43-.13-.61.13-.18.27-.7.87-.86 1.05-.16.18-.31.2-.58.07-.27-.13-1.13-.42-2.15-1.33-.79-.71-1.33-1.58-1.49-1.85-.15-.27-.02-.41.12-.54.12-.12.27-.31.4-.47.13-.16.18-.27.27-.45.09-.18.04-.34-.02-.47-.07-.13-.61-1.47-.84-2.02-.22-.53-.45-.46-.61-.46h-.52c-.18 0-.47.07-.72.34-.25.27-.95.93-.95 2.27s.97 2.63 1.11 2.81c.13.18 1.91 2.92 4.63 4.09.65.28 1.15.45 1.55.57.65.21 1.24.18 1.71.11.52-.08 1.58-.65 1.8-1.28.22-.63.22-1.16.16-1.28-.07-.11-.25-.18-.52-.31z"/></svg>
              </a>
            </div>
          </div>

          <div>
            <h3 className="eyebrow !text-gold-300">Explore</h3>
            <ul className="mt-5 space-y-3 text-sm text-ivory-200/75">
              {[['Home', '/'], ['Residences', '/apartments'], ['Book a Stay', '/book'], ['Amenities', '/#amenities'],
                ['About Us', '/about'], ['Special Offers', '/#offers'], ['Contact', '/contact']].map(([label, to]) => (
                <li key={label}><Link to={to} className="inline-flex items-center gap-1 transition hover:text-gold-200">{label}</Link></li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="eyebrow !text-gold-300">Policies & Support</h3>
            <ul className="mt-5 space-y-3 text-sm text-ivory-200/75">
              <li><Link to="/policies/booking" className="transition hover:text-gold-200">Booking Policies</Link></li>
              <li><Link to="/policies/privacy" className="transition hover:text-gold-200">Privacy Policy</Link></li>
              <li><Link to="/policies/terms" className="transition hover:text-gold-200">Terms & Conditions</Link></li>
              <li><Link to="/contact#faq" className="transition hover:text-gold-200">Frequently Asked Questions</Link></li>
              <li><Link to="/dashboard" className="transition hover:text-gold-200">My Bookings</Link></li>
              <li><Link to="/intake" className="transition hover:text-gold-200">Management Information Form</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="eyebrow !text-gold-300">Concierge</h3>
            <ul className="mt-5 space-y-4 text-sm text-ivory-200/75">
              <li className="flex items-start gap-3"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold-300" /><span>{s?.address || 'Topayinks Luxury Apartments, Nigeria'}</span></li>
              <li className="flex items-center gap-3"><Phone className="h-4 w-4 shrink-0 text-gold-300" />
                <a href={`tel:${(s?.support_phone || '').replace(/\s/g, '')}`} className="transition hover:text-gold-200">{s?.support_phone}</a></li>
              <li className="flex items-center gap-3"><Mail className="h-4 w-4 shrink-0 text-gold-300" />
                <a href={`mailto:${s?.support_email}`} className="transition hover:text-gold-200">{s?.support_email}</a></li>
            </ul>
            <a href={whatsappLink(s?.whatsapp_phone || '', 'Hello Topayinks, I need assistance with a reservation.')}
              target="_blank" rel="noopener noreferrer"
              className="btn btn-gold mt-6 w-full !py-2.5 !text-xs">
              Chat on WhatsApp <ArrowUpRight className="h-4 w-4" />
            </a>
          </div>
        </div>
        <div className="mt-14 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-ivory-200/50 sm:flex-row">
          <p>© {new Date().getFullYear()} Topayinks Luxury Apartments. All rights reserved.</p>
          <p>Your Comfort. Your Space. Your Stay.</p>
        </div>
      </div>
    </footer>
  )
}
