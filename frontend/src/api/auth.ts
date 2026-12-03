import { api, ApiError } from './client'
import type { LoginInput, Session, User } from './types'
import { sessionStore } from '../auth/session'

export async function login(input: LoginInput): Promise<Session> {
  // A bad login must not clear another existing session or redirect in a loop.
  const result = await api.post<Session>('/auth/login', input, { auth: false, notify: false })
  if (!result) throw new ApiError('Đăng nhập không trả thông tin phiên.', 204, 'PROTOCOL')
  return sessionStore.set(result.data)
}
export async function me(signal?: AbortSignal): Promise<User> {
  const result = await api.get<User>('/auth/me', signal === undefined ? {} : { signal })
  const current = sessionStore.get()
  if (current) sessionStore.set({ ...current, user: result.data })
  return result.data
}
export async function logout(): Promise<void> {
  // Expired token (401), network or server errors must not keep the user signed in locally.
  try { await api.noContent('/auth/logout', { method: 'POST', notify: false }) } catch { /* Ignore. */ }
  finally { sessionStore.clear() }
}
