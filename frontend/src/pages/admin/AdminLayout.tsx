import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  LayoutDashboard, CalendarCheck, Building2, Users, FileText, MessageSquare, Bell,
  LogOut, ArrowLeft, ShieldCheck, ClipboardList,
} from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { GlassCard, LoadingState } from '../../components/Glass'
import AdminOverview from './AdminOverview'
import AdminBookings from './AdminBookings'
import AdminApartments from './AdminApartments'
import AdminCustomers from './AdminCustomers'
import AdminContent from './AdminContent'
import AdminSupport from './AdminSupport'
import AdminNotifications from './AdminNotifications'
import AdminIntake from './AdminIntake'

type Tab = 'overview' | 'bookings' | 'apartments' | 'customers' | 'content' | 'support' | 'notifications' | 'intake'

const TABS: { id: Tab; label: string; icon: any }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'bookings', label: 'Bookings', icon: CalendarCheck },
  { id: 'apartments', label: 'Apartments', icon: Building2 },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'content', label: 'Content & Settings', icon: FileText },
  { id: 'intake', label: 'Intake Responses', icon: ClipboardList },
  { id: 'support', label: 'Support & Audit', icon: MessageSquare },
  { id: 'notifications', label: 'Notification Centre', icon: Bell },
]

export default function AdminLayout() {
  const { user, authLoading, logout } = useApp()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab) || 'overview'

  useEffect(() => {
    if (authLoading) return
    if (!user) navigate('/auth?redirect=/admin')
    else if (user.role !== 'admin') navigate('/dashboard')
  }, [user?.id, user?.role, authLoading])

  if (authLoading || !user || user.role !== 'admin') return <LoadingState text="Verifying administrator access…" />

  const selectTab = (t: Tab) => setParams({ tab: t })

  return (
    <main className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5" /> Admin Console</p>
          <h1 className="mt-2 font-display text-5xl font-medium text-charcoal">Property management.</h1>
          <p className="mt-2 text-sm text-charcoal-muted">Reservations, inventory, pricing, content, and guest care — all in one place.</p>
        </div>
        <div className="flex gap-2">
          <Link to="/dashboard" className="btn btn-glass !text-xs"><ArrowLeft className="h-4 w-4" /> Guest Dashboard</Link>
          <button onClick={logout} className="btn btn-outline !text-xs"><LogOut className="h-4 w-4" /> Sign Out</button>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[230px_1fr]">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <GlassCard className="p-3">
            <nav className="flex gap-1 overflow-x-auto no-scrollbar lg:flex-col">
              {TABS.map((t) => (
                <button key={t.id} onClick={() => selectTab(t.id)}
                  className={`flex shrink-0 items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium transition lg:w-full ${
                    tab === t.id ? 'bg-burgundy-700 text-ivory-50 shadow-sm' : 'text-charcoal-muted hover:bg-white/70'}`}>
                  <t.icon className="h-4 w-4" /> {t.label}
                </button>
              ))}
            </nav>
          </GlassCard>
        </aside>
        <div className="min-w-0">
          {tab === 'overview' && <AdminOverview onNavigate={selectTab} />}
          {tab === 'bookings' && <AdminBookings />}
          {tab === 'apartments' && <AdminApartments />}
          {tab === 'customers' && <AdminCustomers />}
          {tab === 'content' && <AdminContent />}
          {tab === 'intake' && <AdminIntake />}
          {tab === 'support' && <AdminSupport />}
          {tab === 'notifications' && <AdminNotifications />}
        </div>
      </div>
    </main>
  )
}
