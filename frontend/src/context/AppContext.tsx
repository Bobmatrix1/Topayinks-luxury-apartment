import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api, getToken, http, invalidateSiteContent, loadSiteContent, setToken } from '../lib/api'
import type { PublicPayload, User } from '../lib/types'

type ToastType = 'success' | 'error' | 'info'
interface ToastItem { id: number; message: string; type: ToastType }
interface AppState {
  site: PublicPayload | null
  siteLoading: boolean
  user: User | null
  authLoading: boolean
  toasts: ToastItem[]
  toast: (message: string, type?: ToastType) => void
  refreshSite: () => Promise<void>
  refreshUser: () => Promise<void>
  login: (email: string, password: string) => Promise<User>
  register: (payload: { full_name: string; email: string; phone: string; password: string }) => Promise<User>
  logout: () => Promise<void>
}

const AppCtx = createContext<AppState | null>(null)

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [site, setSite] = useState<PublicPayload | null>(null)
  const [siteLoading, setSiteLoading] = useState(true)
  const [user, setUser] = useState<User | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [toasts, setToasts] = useState<ToastItem[]>([])

  const toast = useCallback((message: string, type: ToastType = 'info') => {
    const id = Date.now() + Math.random()
    setToasts((prev) => [...prev, { id, message, type }])
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4500)
  }, [])

  const refreshSite = useCallback(async () => {
    invalidateSiteContent()
    try {
      setSite(await loadSiteContent())
    } catch (e: any) {
      toast(e?.message || 'Unable to load site content', 'error')
    } finally {
      setSiteLoading(false)
    }
  }, [toast])

  const refreshUser = useCallback(async () => {
    if (!getToken()) {
      setUser(null)
      setAuthLoading(false)
      return
    }
    try {
      const res = await http.get<{ user: User }>('/auth/me')
      setUser(res.user)
    } catch {
      setToken(null)
      setUser(null)
    } finally {
      setAuthLoading(false)
    }
  }, [])

  useEffect(() => {
    refreshSite()
    refreshUser()
  }, [refreshSite, refreshUser])

  // Firebase Auth integration when production Firebase config is present
  useEffect(() => {
    if (!site?.config.firebase_auth_enabled || !site.config.firebase_config) return
    let unsub: (() => void) | undefined
    ;(async () => {
      try {
        const [{ initializeApp, getApps }, { getAuth, onAuthStateChanged }] = await Promise.all([
          import('firebase/app'), import('firebase/auth'),
        ])
        const cfg = site.config.firebase_config!
        const app = getApps().length ? getApps()[0] : initializeApp(cfg)
        const auth = getAuth(app)
        unsub = onAuthStateChanged(auth, async (fbUser) => {
          if (fbUser) {
            const idToken = await fbUser.getIdToken()
            setToken(idToken)
            await refreshUser()
          } else if (getToken()?.startsWith('eyJ')) {
            setToken(null)
            setUser(null)
          }
        })
      } catch (err) {
        console.warn('Firebase Auth init failed', err)
      }
    })()
    return () => unsub?.()
  }, [site?.config.firebase_auth_enabled, site?.config.firebase_config, refreshUser])

  const login = useCallback(async (email: string, password: string) => {
    const res = await http.post<{ token: string; user: User }>('/auth/login', { email, password })
    setToken(res.token)
    setUser(res.user)
    return res.user
  }, [])

  const register = useCallback(async (payload: { full_name: string; email: string; phone: string; password: string }) => {
    const res = await http.post<{ token: string; user: User }>('/auth/register', payload)
    setToken(res.token)
    setUser(res.user)
    return res.user
  }, [])

  const logout = useCallback(async () => {
    try {
      if (site?.config.firebase_auth_enabled) {
        const { getAuth, signOut } = await import('firebase/auth')
        await signOut(getAuth()).catch(() => {})
      }
    } catch { /* noop */ }
    setToken(null)
    setUser(null)
    toast('You have been signed out.', 'info')
  }, [site?.config.firebase_auth_enabled, toast])

  return (
    <AppCtx.Provider value={{ site, siteLoading, user, authLoading, toasts, toast, refreshSite, refreshUser, login, register, logout }}>
      {children}
      <div className="pointer-events-none fixed bottom-24 right-4 z-[100] flex w-[min(92vw,380px)] flex-col gap-2 sm:bottom-6 sm:right-6">
        {toasts.map((t) => (
          <div key={t.id} className={`glass-strong pointer-events-auto rounded-2xl px-5 py-4 text-sm shadow-glass-lg transition-all ${
            t.type === 'error' ? 'border-l-4 border-l-burgundy-700' : t.type === 'success' ? 'border-l-4 border-l-emerald-600' : 'border-l-4 border-l-gold-400'
          }`}>
            <p className="font-medium text-charcoal">{t.message}</p>
          </div>
        ))}
      </div>
    </AppCtx.Provider>
  )
}

export function useApp() {
  const ctx = useContext(AppCtx)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}

export { api }
