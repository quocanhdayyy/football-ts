import { env } from '../config/env'
import { sessionStore } from '../auth/session'
import type { SessionStore } from '../auth/session'
import type { ApiResponse, PageMeta, QueryParams } from './types'

export class ApiError extends Error {
  readonly status: number | null
  readonly code: 'HTTP' | 'NETWORK' | 'PROTOCOL' | 'INVALID_REQUEST'
  readonly retryAfter: string | null
  constructor(message: string, status: number | null, code: ApiError['code'] = 'HTTP', retryAfter: string | null = null) {
    super(message)
    this.name = 'ApiError'; this.status = status; this.code = code; this.retryAfter = retryAfter
  }
}

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE'
export type RequestOptions = {
  method?: Method
  body?: unknown
  query?: QueryParams
  headers?: HeadersInit
  signal?: AbortSignal
  auth?: boolean
  notify?: boolean
}
type ClientOptions = {
  baseUrl: string
  session?: SessionStore
  fetch?: typeof fetch
  onUnauthorized?: () => void
  onForbidden?: () => void
  onError?: (error: ApiError) => void
}
export type ApiEvent = { type: 'unauthorized' } | { type: 'forbidden' } | { type: 'error'; error: ApiError }
const listeners = new Set<(event: ApiEvent) => void>()
export function subscribeApiEvents(listener: (event: ApiEvent) => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
const emit = (event: ApiEvent) => { for (const listener of listeners) listener(event) }
const record = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value)
const validMeta = (value: unknown): value is PageMeta => record(value)
  && typeof value.page === 'number' && Number.isInteger(value.page) && value.page > 0
  && typeof value.pageSize === 'number' && Number.isInteger(value.pageSize) && value.pageSize > 0 && value.pageSize <= 100
  && typeof value.total === 'number' && Number.isInteger(value.total) && value.total >= 0

export function createApiClient(options: ClientOptions) {
  const store = options.session ?? sessionStore
  const fetcher = options.fetch ?? ((...args: Parameters<typeof fetch>) => globalThis.fetch(...args))
  let notifiedUnauthorized = false
  const invalidate = (usedToken: string | undefined) => {
    // A late 401 from an old request must not erase a newer login.
    if (store.get()?.accessToken !== usedToken || notifiedUnauthorized) return
    notifiedUnauthorized = true
    store.clear()
    options.onUnauthorized?.()
  }
  const urlFor = (path: string, query?: QueryParams) => {
    const invalid = () => new ApiError('Đường dẫn API không hợp lệ.', null, 'INVALID_REQUEST')
    if (!path.startsWith('/') || path.startsWith('//') || /[\\#\u0000-\u001f]/.test(path)) throw invalid()
    let base: URL, url: URL
    try { base = new URL(options.baseUrl); url = new URL(options.baseUrl.replace(/\/+$/, '') + path) } catch { throw invalid() }
    const prefix = base.pathname.replace(/\/+$/, '') + '/'
    if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password || base.search || base.hash
      || url.origin !== base.origin || !url.pathname.startsWith(prefix)) throw invalid()
    for (const [key, value] of Object.entries(query ?? {})) if (value !== undefined && value !== null) url.searchParams.set(key, String(value))
    return url.toString()
  }

  async function perform<T>(path: string, settings: RequestOptions, format: 'envelope' | 'raw' | 'empty'): Promise<T | null> {
    const auth = settings.auth !== false
    try {
      const session = auth ? store.get() : null
      const usedToken = session?.accessToken
      if (usedToken) notifiedUnauthorized = false
      if (session && Date.parse(session.expiresAt) <= Date.now()) {
        invalidate(usedToken)
        throw new ApiError('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.', 401)
      }
      const method = settings.method ?? 'GET'
      if (method === 'GET' && settings.body !== undefined) throw new ApiError('GET không được gửi body.', null, 'INVALID_REQUEST')
      const url = urlFor(path, settings.query)
      const headers = new Headers(settings.headers)
      headers.set('Accept', 'application/json')
      headers.delete('Authorization')
      if (usedToken) headers.set('Authorization', `Bearer ${usedToken}`)
      if (settings.body !== undefined) headers.set('Content-Type', 'application/json')
      let response: Response
      try {
        response = await fetcher(url, {
          method, headers, credentials: 'omit', cache: 'no-store',
          ...(settings.body === undefined ? {} : { body: JSON.stringify(settings.body) }),
          ...(settings.signal === undefined ? {} : { signal: settings.signal }),
        })
      } catch (error) {
        if (settings.signal?.aborted || (error instanceof Error && error.name === 'AbortError')) throw error
        throw new ApiError('Không kết nối được backend. Kiểm tra mạng và VITE_API_BASE.', null, 'NETWORK')
      }
      if (response.status === 204) {
        if (format === 'envelope' || format === 'raw' || format === 'empty') return null
      }
      let payload: unknown
      let json = false
      try {
        const text = await response.text()
        if (/[/+]json(?:\s*;|$)/i.test(response.headers.get('content-type') ?? '')) { payload = JSON.parse(text); json = true }
      } catch (error) {
        if (settings.signal?.aborted || (error instanceof Error && error.name === 'AbortError')) throw error
      }
      if (!response.ok) {
        const message = record(payload) && typeof payload.message === 'string' && payload.message.trim()
          ? payload.message : `Backend trả lỗi HTTP ${response.status}. Vui lòng thử lại.`
        if (response.status === 401 && auth) invalidate(usedToken)
        // Role is re-read by the backend on every request; a 403 may mean it changed.
        if (response.status === 403 && usedToken) options.onForbidden?.()
        throw new ApiError(message, response.status, 'HTTP', response.headers.get('Retry-After'))
      }
      if (format === 'empty') throw new ApiError('API phải trả HTTP 204 không có body.', response.status, 'PROTOCOL')
      if (!json) throw new ApiError('Backend không trả JSON hợp lệ. Kiểm tra địa chỉ API.', response.status, 'PROTOCOL')
      if (format === 'raw') return payload as T
      if (!record(payload) || payload.status !== 'success' || !Object.hasOwn(payload, 'data')
        || (payload.meta !== undefined && !validMeta(payload.meta))) {
        throw new ApiError('Response API không đúng cấu trúc status/data/meta.', response.status, 'PROTOCOL')
      }
      return payload as T
    } catch (error) {
      if (error instanceof ApiError && settings.notify !== false && !(auth && error.status === 401)) options.onError?.(error)
      throw error
    }
  }
  const request = <T>(path: string, settings: RequestOptions = {}) => perform<ApiResponse<T>>(path, settings, 'envelope')
  return {
    request,
    async get<T>(path: string, settings: Omit<RequestOptions, 'method' | 'body'> = {}): Promise<ApiResponse<T>> {
      const result = await request<T>(path, { ...settings, method: 'GET' })
      if (result === null) throw new ApiError('GET cần response JSON, backend lại trả 204.', 204, 'PROTOCOL')
      return result
    },
    post: <T>(path: string, body: unknown, settings: Omit<RequestOptions, 'method' | 'body'> = {}) => request<T>(path, { ...settings, method: 'POST', body }),
    patch: <T>(path: string, body: unknown, settings: Omit<RequestOptions, 'method' | 'body'> = {}) => request<T>(path, { ...settings, method: 'PATCH', body }),
    raw: <T>(path: string, settings: RequestOptions = {}) => perform<T>(path, settings, 'raw'),
    async noContent(path: string, settings: RequestOptions & { method: Method }): Promise<void> { await perform(path, settings, 'empty') },
  }
}

export const api = createApiClient({
  baseUrl: env.apiBase,
  onUnauthorized: () => emit({ type: 'unauthorized' }),
  onForbidden: () => emit({ type: 'forbidden' }),
  onError: error => emit({ type: 'error', error }),
})
