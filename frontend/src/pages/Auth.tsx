import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Lock, Mail, User, Phone, ArrowRight, ShieldCheck } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { BrandMark } from '../components/Icons'
import { GlassCard } from '../components/Glass'

export default function Auth() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { login, register, toast, user } = useApp()
  const [mode, setMode] = useState<'login' | 'register'>(params.get('mode') === 'register' ? 'register' : 'login')
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState({ full_name: '', email: '', phone: '', password: '' })

  const afterAuth = (role: string) => {
    toast(mode === 'register' ? 'Welcome to Topayinks. Your account is ready.' : 'Welcome back.', 'success')
    navigate(params.get('redirect') || (role === 'admin' ? '/admin' : '/dashboard'))
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      if (mode === 'login') {
        const u = await login(form.email, form.password)
        afterAuth(u.role)
      } else {
        const u = await register({ full_name: form.full_name, email: form.email, phone: form.phone, password: form.password })
        afterAuth(u.role)
      }
    } catch (err: any) {
      toast(err.message || 'Authentication failed', 'error')
    } finally { setLoading(false) }
  }

  const sideImage = mode === 'login' ? '/images/room-two-d.jpg' : '/images/living-a.jpg'
  const sideAlt = mode === 'login' ? 'Topayinks luxury bedroom' : 'Topayinks luxury living space'

  return (
    <main className="relative mx-auto flex min-h-[82vh] max-w-6xl items-center px-4 py-10 sm:px-6 sm:py-12">
      <div className="grid w-full items-center gap-8 lg:grid-cols-2 lg:gap-10">
        <div className="order-2 hidden lg:order-1 lg:block">
          <p className="eyebrow">Guest Account</p>
          <h1 className="mt-3 font-display text-5xl font-medium leading-[1.02] text-charcoal xl:text-6xl">
            Your stays, beautifully organised.
          </h1>
          <p className="mt-5 max-w-md text-[15px] leading-relaxed text-charcoal-muted">
            Save your details, reserve in moments, verify payments, download receipts, and manage every upcoming stay from one serene dashboard.
          </p>
          <div className="mt-8 overflow-hidden rounded-[28px] shadow-glass">
            <img key={sideImage} src={sideImage} alt={sideAlt}
              className="aspect-[16/10] w-full object-cover transition-all duration-700 ease-out hover:scale-[1.02]" />
          </div>
        </div>

        <GlassCard strong className="order-1 mx-auto w-full max-w-md p-6 sm:p-9 lg:order-2">
          <div className="flex flex-col items-center text-center">
            <Link to="/" className="group inline-flex flex-col items-center gap-2 transition-transform duration-300 hover:-translate-y-1.5">
              <BrandMark className="h-14 w-14 transition-transform duration-300 group-hover:scale-110 group-hover:drop-shadow-[0_10px_18px_rgba(92,31,46,0.22)]" />
              <div>
                <p className="font-blackletter text-[34px] font-normal leading-none text-burgundy-700">Topayinks</p>
                <p className="mt-1 text-[9px] uppercase tracking-[0.28em] text-gold-600">Luxury Apartments</p>
              </div>
            </Link>
          </div>

          <div className="mt-7 flex rounded-2xl bg-ivory-200/70 p-1">
            {(['login', 'register'] as const).map((m) => (
              <button key={m} type="button" onClick={() => setMode(m)}
                className={`flex-1 rounded-xl py-2.5 text-xs font-semibold transition ${mode === m ? 'bg-white text-burgundy-700 shadow-sm' : 'text-charcoal-muted hover:text-burgundy-700'}`}>
                {m === 'login' ? 'Sign In' : 'Create Account'}
              </button>
            ))}
          </div>
          <h2 className="mt-6 text-center font-display text-3xl font-medium text-charcoal">
            {mode === 'login' ? 'Welcome back' : 'Join Topayinks'}
          </h2>
          <p className="mt-1 text-center text-xs text-charcoal-muted">
            {mode === 'login' ? 'Sign in to manage your reservations.' : 'Create an account to book and track your stays.'}
          </p>

          <form onSubmit={submit} className="mt-6 space-y-4">
            {mode === 'register' && (
              <>
                <div><label className="field-label">Full name</label>
                  <div className="relative"><User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5c1f2e] dark:text-[#f0c9a8] z-10" />
                    <input required minLength={2} className="field !pl-10" value={form.full_name}
                      onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))} placeholder="Adaeze Okonkwo" /></div>
                </div>
                <div><label className="field-label">Phone number</label>
                  <div className="relative"><Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5c1f2e] dark:text-[#f0c9a8] z-10" />
                    <input required pattern="^[+0-9()\-\s]+$" className="field !pl-10" value={form.phone}
                      onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} placeholder="+234 801 234 5678" /></div>
                </div>
              </>
            )}
            <div><label className="field-label">Email address</label>
              <div className="relative"><Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5c1f2e] dark:text-[#f0c9a8] z-10" />
                <input type="email" required className="field !pl-10" value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} placeholder="you@example.com" /></div>
            </div>
            <div><label className="field-label">Password</label>
              <div className="relative"><Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5c1f2e] dark:text-[#f0c9a8] z-10" />
                <input type="password" required minLength={8} className="field !pl-10" value={form.password}
                  onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} placeholder="At least 8 characters" /></div>
            </div>
            <button disabled={loading} className="btn btn-primary w-full !py-3.5">
              {loading ? 'Please wait.' : mode === 'login' ? 'Sign In' : 'Create Account'} <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-6 overflow-hidden rounded-2xl lg:hidden">
            <img key={sideImage + '-m'} src={sideImage} alt={sideAlt} className="aspect-[16/9] w-full object-cover transition-all duration-700" />
          </div>
          <p className="mt-6 flex items-center justify-center gap-1.5 text-[11px] text-charcoal-soft">
            <ShieldCheck className="h-3.5 w-3.5 text-[#5c1f2e] dark:text-[#f0c9a8] z-10" /> Protected authentication · Your details are never shared
          </p>
          <p className="mt-4 text-center text-[11px] text-charcoal-soft">
            Just browsing? <Link to="/apartments" className="font-semibold text-burgundy-700 hover:underline">Explore residences</Link>
          </p>
        </GlassCard>
      </div>
    </main>
  )
}


