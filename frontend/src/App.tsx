import { lazy, Suspense, useEffect, useState } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import { AppProvider } from './context/AppContext'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import { LoadingState } from './components/Glass'
import Home from './pages/Home'
import Apartments from './pages/Apartments'
import ApartmentDetail from './pages/ApartmentDetail'
import Checkout from './pages/Checkout'
import PaymentSandbox from './pages/PaymentSandbox'
import PaymentCallback from './pages/PaymentCallback'
import Auth from './pages/Auth'
import About from './pages/About'
import Contact from './pages/Contact'
import Policies from './pages/Policies'

const Dashboard = lazy(() => import('./pages/Dashboard'))
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'))
const IntakeForm = lazy(() => import('./pages/IntakeForm'))

const TITLES: Record<string, string> = {
  '/': 'Topayinks Luxury Apartments | Your Comfort. Your Space. Your Stay.',
  '/apartments': 'Explore Residences | Topayinks Luxury Apartments',
  '/about': 'About Us | Topayinks Luxury Apartments',
  '/contact': 'Contact & Concierge | Topayinks Luxury Apartments',
  '/auth': 'Sign In or Register | Topayinks Luxury Apartments',
  '/dashboard': 'My Bookings | Topayinks Luxury Apartments',
  '/admin': 'Admin Console | Topayinks Luxury Apartments',
  '/intake': 'Management Information Form | Topayinks Luxury Apartments',
}

function ScrollManager() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (hash) {
      window.setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' }), 80)
    } else window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
    document.title = TITLES[pathname] || 'Topayinks Luxury Apartments'
  }, [pathname, hash])
  return null
}

function BackToTop() {
  const [show, setShow] = useState(false)
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 500)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  if (!show) return null
  return (
    <button
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      aria-label="Back to top"
      className="fixed bottom-[92px] right-4 z-40 flex h-11 w-11 items-center justify-center rounded-full border border-white/70 bg-white/80 text-burgundy-700 shadow-glass backdrop-blur-xl transition hover:-translate-y-1 hover:bg-white dark:border-white/10 dark:bg-[#241b1e]/90 dark:text-gold-200 lg:bottom-6"
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m18 15-6-6-6 6"/></svg>
    </button>
  )
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <ScrollManager />
        <div className="flex min-h-screen flex-col">
          <Navbar />
          <div className="flex-1 pb-20 lg:pb-0">
            <Suspense fallback={<LoadingState text="Loading…" />}>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/apartments" element={<Apartments mode="browse" />} />
                <Route path="/book" element={<Apartments mode="book" />} />
                <Route path="/apartments/:id" element={<ApartmentDetail />} />
                <Route path="/checkout/:reference" element={<Checkout />} />
                <Route path="/payment/sandbox" element={<PaymentSandbox />} />
                <Route path="/payment/callback" element={<PaymentCallback />} />
                <Route path="/auth" element={<Auth />} />
                <Route path="/about" element={<About />} />
                <Route path="/contact" element={<Contact />} />
                <Route path="/policies/:type" element={<Policies />} />
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/admin" element={<AdminLayout />} />
                <Route path="/intake" element={<IntakeForm />} />
                <Route path="*" element={<Home />} />
              </Routes>
            </Suspense>
          </div>
          <Footer />
        </div>
        <BackToTop />
      </BrowserRouter>
    </AppProvider>
  )
}
