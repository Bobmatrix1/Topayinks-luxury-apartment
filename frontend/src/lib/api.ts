import type { PublicPayload } from './types'

const TOKEN_KEY = 'topayinks_token'
const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) || '/api'

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}
export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

export class ApiError extends Error {
  status: number
  data: any
  constructor(message: string, status: number, data?: any) {
    super(message)
    this.status = status
    this.data = data
  }
}

export async function api<T = any>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers)
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  const token = getToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)

  let response: Response
  try {
    response = await fetch(`${API_BASE}${path}`, { ...options, headers })
  } catch {
    throw new ApiError('Unable to reach the server. Please check your connection and try again.', 0)
  }
  const contentType = response.headers.get('content-type') || ''
  const data = contentType.includes('application/json') ? await response.json() : await response.text()
  if (!response.ok) {
    const detail = typeof data === 'object' ? data?.detail : data
    const message = typeof detail === 'string' ? detail : detail?.message || 'Something went wrong. Please try again.'
    throw new ApiError(message, response.status, data)
  }
  return data as T
}

export const http = {
  get: <T = any>(path: string) => api<T>(path),
  post: <T = any>(path: string, body?: unknown) =>
    api<T>(path, { method: 'POST', body: body instanceof FormData ? body : JSON.stringify(body ?? {}) }),
  patch: <T = any>(path: string, body?: unknown) =>
    api<T>(path, { method: 'PATCH', body: JSON.stringify(body ?? {}) }),
  put: <T = any>(path: string, body?: unknown) =>
    api<T>(path, { method: 'PUT', body: JSON.stringify(body ?? {}) }),
  delete: <T = any>(path: string) => api<T>(path, { method: 'DELETE' }),
}

let cachedSite: PublicPayload | null = null
export async function loadSiteContent(): Promise<PublicPayload> {
  if (cachedSite) return cachedSite
  cachedSite = await http.get<PublicPayload>('/content')
  return cachedSite
}
export function invalidateSiteContent() {
  cachedSite = null
}

export async function openReceipt(bookingId: string, download = false) {
  const token = getToken()
  const res = await fetch(`${API_BASE}/bookings/${bookingId}/receipt`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
  if (!res.ok) throw new ApiError('Unable to load receipt', res.status)
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.target = '_blank'
  if (download) a.download = `Topayinks-Receipt-${bookingId}.html`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
