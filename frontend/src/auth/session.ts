import type { Session, UserRole } from '../api/types'

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
export const SESSION_KEY = 'football-transfer.session'
const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

function normalize(value: unknown): Session | null {
  if (!record(value) || typeof value.accessToken !== 'string' || !/^[a-f0-9]{64}$/i.test(value.accessToken)
    || value.tokenType !== 'Bearer' || typeof value.expiresAt !== 'string'
    || !Number.isFinite(Date.parse(value.expiresAt)) || Date.parse(value.expiresAt) <= Date.now()) return null
  const user = value.user
  if (!record(user) || typeof user.id !== 'number' || !Number.isInteger(user.id) || user.id < 1
    || typeof user.username !== 'string' || !user.username.trim() || typeof user.email !== 'string' || !user.email.trim()
    || !['ADMIN', 'SCOUT'].includes(String(user.role)) || typeof user.createdAt !== 'string'
    || !Number.isFinite(Date.parse(user.createdAt))) return null
  // Persist only public session fields, never an arbitrary login form or response.
  return Object.freeze({
    accessToken: value.accessToken, tokenType: 'Bearer', expiresAt: value.expiresAt,
    user: Object.freeze({ id: user.id, username: user.username, email: user.email, role: user.role as UserRole, createdAt: user.createdAt }),
  })
}

function browserStorage(): StorageLike | undefined {
  try { return typeof window === 'undefined' ? undefined : window.sessionStorage } catch { return undefined }
}

export function createSessionStore(storage: StorageLike | undefined = browserStorage()) {
  const listeners = new Set<() => void>()
  let current: Session | null = null
  try {
    const raw = storage?.getItem(SESSION_KEY)
    current = raw ? normalize(JSON.parse(raw)) : null
    if (!current) storage?.removeItem(SESSION_KEY)
  } catch {
    try { storage?.removeItem(SESSION_KEY) } catch { /* Memory-only fallback. */ }
  }
  const notify = () => { for (const listener of listeners) listener() }
  return {
    get: () => current,
    set(value: Session): Session {
      const session = normalize(value)
      if (!session) throw new Error('Phiên đăng nhập không hợp lệ hoặc đã hết hạn.')
      current = session
      try { storage?.setItem(SESSION_KEY, JSON.stringify(session)) } catch { /* Still usable in memory. */ }
      notify()
      return session
    },
    clear() {
      current = null
      try { storage?.removeItem(SESSION_KEY) } catch { /* Still clear the in-memory session. */ }
      notify()
    },
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
  }
}
export type SessionStore = ReturnType<typeof createSessionStore>
export const sessionStore = createSessionStore()
