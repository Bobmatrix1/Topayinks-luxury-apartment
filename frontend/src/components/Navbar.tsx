import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Menu, X, User, LogOut, LayoutDashboard, CalendarCheck, ChevronRight, Home, Building2, Phone, Info, Sun, Moon } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { BrandMark } from './Icons'
import { applyTheme, getInitialTheme, setTheme, type Theme } from '../lib/theme'

const NAV = [
  { label: 'Home', to: '/', icon: Home },
  { label: 'Residences', to: '/apartments', icon: Building2 },
  { label: 'Book', to: '/book', icon: CalendarCheck },
  { label: 'About Us', to: '/about', icon: Info },
  { label: 'Contact', to: '/contact', icon: Phone },
]

export default function Navbar() {
  const { user, logout, site } = useApp()
  const [open, setOpen] = useState(false)
  const [theme, setThemeState] = useState<Theme>('light')
  const [menuHl, setMenuHl] = useState({ top: 0, height: 0, show: false })
  const menuRef = useRef<HTMLDivElement>(null)
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => { setThemeState(getInitialTheme()) }, [])
  useEffect(() => { setOpen(false) }, [location.pathname, location.hash])

  const toggle = () => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark'
    setThemeState(next)
    setTheme(next)
  }

  const handleHash = (to: string) => {
    if (to.includes('#')) {
      const [path, hash] = to.split('#')
      if (location.pathname === (path || '/')) {
        document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth' })
      } else {
        navigate(to)
      }
    }
  }

  const mobileItems = [
    { label: 'Home', to: '/', icon: Home, onClick: undefined as undefined | (() => void) },
    { label: 'Residences', to: '/apartments', icon: Building2, onClick: undefined as undefined | (() => void) },
    { label: 'Book', to: '/book', icon: CalendarCheck, onClick: undefined as undefined | (() => void), primary: true },
    { label: 'Contact', to: '/contact', icon: Phone, onClick: undefined as undefined | (() => void) },
    { label: user ? 'Profile' : 'Sign In', to: user ? '/dashboard' : '/auth', icon: User, onClick: undefined as undefined | (() => void) },
  ]

  return (
    <>
      <header className="glass-nav sticky top-0 z-50 w-full">
        <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between gap-4 px-4 sm:h-[72px] sm:px-6 lg:px-8">
          <Link to="/" className="group flex items-center gap-3" aria-label="Topayinks Luxury Apartments home">
            <BrandMark className="h-10 w-10 transition-transform duration-300 group-hover:scale-105" />
            <div className="leading-none">
              <span className="block font-blackletter text-[28px] font-normal leading-none text-burgundy-700 sm:text-[30px]">Topayinks</span>
              <span className="block text-[8px] font-semibold uppercase tracking-[0.30em] text-gold-600 sm:text-[9px]">Luxury Apartments</span>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 lg:flex" aria-label="Main navigation">
            {NAV.map((item) => (
              <NavLink key={item.label} to={item.to} end={item.to === '/'}
                className={({ isActive }) => `rounded-xl px-3.5 py-2 text-[13px] font-medium transition-colors ${
                  isActive ? 'bg-burgundy-50 text-burgundy-700' : 'text-charcoal hover:bg-white/70 hover:text-burgundy-700 dark:text-ivory-100/85'}`}>
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-2 lg:flex">
            <button onClick={toggle} aria-label="Toggle theme"
              className="rounded-xl border border-burgundy-700/15 bg-white/80 p-2.5 text-burgundy-700 shadow-sm transition hover:bg-white hover:text-burgundy-700 dark:border-white/10 dark:bg-white/10 dark:text-gold-200">
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            {user ? (
              <>
                {user.role === 'admin' && (
                  <Link to="/admin" className="btn btn-glass !px-3.5 !py-2.5 !text-xs">
                    <LayoutDashboard className="h-4 w-4" /> Admin
                  </Link>
                )}
                <Link to="/dashboard" className="btn btn-glass !px-3.5 !py-2.5 !text-xs">
                  <User className="h-4 w-4" /> Profile
                </Link>
                <button onClick={logout} title="Sign out" className="rounded-xl p-2.5 text-charcoal-muted transition-colors hover:bg-white/70 hover:text-burgundy-700">
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            ) : (
              <Link to="/auth" className="btn btn-glass !px-4 !py-2.5 !text-xs">
                <User className="h-4 w-4" /> Sign In
              </Link>
            )}
            <Link to="/book" className="btn btn-primary !px-5 !py-2.5 !text-xs">
              Book Now <ChevronRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            <button onClick={toggle} aria-label="Toggle theme"
              className="rounded-xl border border-burgundy-700/15 bg-white/80 p-2.5 text-burgundy-700 shadow-sm transition hover:bg-white dark:border-white/10 dark:bg-white/10 dark:text-gold-200">
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button className="rounded-xl p-2.5 text-burgundy-700 transition hover:bg-white/70"
              onClick={() => setOpen((v) => !v)} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open}>
              {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {open && (
          <div className="border-t border-white/70 bg-[#fbf8f4] px-4 pb-5 pt-3 shadow-glass-lg backdrop-blur-2xl dark:bg-[#1d1719] lg:hidden">
            <nav ref={menuRef} className="relative flex flex-col gap-1" aria-label="Mobile navigation"
              onMouseLeave={() => setMenuHl((h) => ({ ...h, show: false }))}>
              <div aria-hidden="true"
                className="pointer-events-none absolute left-0 right-0 rounded-xl bg-burgundy-700/[0.08] ring-1 ring-burgundy-700/10 transition-all duration-150 ease-out dark:bg-gold-300/10 dark:ring-gold-300/20"
                style={{ top: menuHl.top, height: menuHl.height, opacity: menuHl.show ? 1 : 0 }} />
              {NAV.map((item) => (
                <NavLink key={item.label} to={item.to} end={item.to === '/'}
                  onMouseEnter={(e) => {
                    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                    const pr = menuRef.current?.getBoundingClientRect();
                    if (pr) setMenuHl({ top: r.top - pr.top + (menuRef.current?.scrollTop || 0), height: r.height, show: true });
                  }}
                  className={({ isActive }) => `relative z-[1] rounded-xl px-4 py-3 text-sm font-semibold transition-colors ${isActive ? 'bg-burgundy-50 text-burgundy-700 dark:bg-white/10 dark:text-gold-200' : 'text-[#231f20] dark:text-[#f5efea]'}`}>
                  {item.label}
                </NavLink>
              ))}
              <div className="my-2 h-px bg-white/80" />
              {user ? (
                <>
                  <Link to="/dashboard"
                    onMouseEnter={(e) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); const pr = menuRef.current?.getBoundingClientRect(); if (pr) setMenuHl({ top: r.top - pr.top, height: r.height, show: true }); }}
                    className="relative z-[1] flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-[#231f20] dark:text-[#f5efea]">
                    <CalendarCheck className="h-4 w-4" /> My Bookings
                  </Link>
                  {user.role === 'admin' && (
                    <Link to="/admin"
                      onMouseEnter={(e) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); const pr = menuRef.current?.getBoundingClientRect(); if (pr) setMenuHl({ top: r.top - pr.top, height: r.height, show: true }); }}
                      className="relative z-[1] flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-[#231f20] dark:text-[#f5efea]">
                      <LayoutDashboard className="h-4 w-4" /> Admin Dashboard
                    </Link>
                  )}
                  <button onClick={logout}
                    onMouseEnter={(e) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); const pr = menuRef.current?.getBoundingClientRect(); if (pr) setMenuHl({ top: r.top - pr.top, height: r.height, show: true }); }}
                    className="relative z-[1] flex items-center gap-2 rounded-xl px-4 py-3 text-left text-sm font-medium text-burgundy-700 dark:text-gold-300">
                    <LogOut className="h-4 w-4" /> Sign Out
                  </button>
                </>
              ) : (
                <Link to="/auth"
                  onMouseEnter={(e) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); const pr = menuRef.current?.getBoundingClientRect(); if (pr) setMenuHl({ top: r.top - pr.top, height: r.height, show: true }); }}
                  className="relative z-[1] flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-[#231f20] dark:text-[#f5efea]">
                  <User className="h-4 w-4" /> Sign In / Register
                </Link>
              )}
              <Link to="/book" className="btn btn-primary relative z-[1] mt-2 w-full">Book Your Stay</Link>
            </nav>
            <p className="mt-4 text-center text-[11px] tracking-wider text-charcoal-soft">{site?.settings.brand_motto}</p>
          </div>
        )}
      </header>

      {/* Floating mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-50 px-4 pb-[max(10px,env(safe-area-inset-bottom))] lg:hidden" aria-label="Mobile quick navigation">
        <div className="mx-auto grid max-w-[420px] grid-cols-5 items-center gap-0.5 rounded-full border border-white/45 bg-white/35 px-2 py-1.5 shadow-glass-lg backdrop-blur-2xl dark:border-white/10 dark:bg-[#1d1719]/50">
          {mobileItems.map((item) => {
            const Icon = item.icon
            const active = item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to)
            if (item.primary) {
              return (
                <Link key={item.label} to={item.to} className="flex flex-col items-center gap-0.5 -mt-4">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-burgundy-700 text-ivory-50 shadow-[0_10px_22px_rgba(92,31,46,0.32)] ring-4 ring-white/55 dark:ring-[#1d1719]/70">
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <span className="text-[9px] font-semibold text-burgundy-700 dark:text-gold-200">{item.label}</span>
                </Link>
              )
            }
            return (
              <Link key={item.label} to={item.to}
                className={`flex flex-col items-center gap-0.5 rounded-2xl px-1 py-1.5 transition ${active ? 'text-burgundy-700 dark:text-gold-200' : 'text-charcoal/85 hover:text-burgundy-700 dark:text-ivory-100/80'}`}>
                <Icon className={`h-[18px] w-[18px] ${active ? 'scale-110' : ''} transition-transform`} />
                <span className="text-[9px] font-medium leading-none">{item.label}</span>
              </Link>
            )
          })}
        </div>
      </nav>
    </>
  )
}
