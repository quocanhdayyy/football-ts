import { createContext, useContext } from 'react'
import type { LoginInput, Session, User, UserRole } from '../api/types'

export type AuthStatus = 'checking' | 'authenticated' | 'anonymous'
export type AuthContextValue = {
  status: AuthStatus
  session: Session | null
  user: User | null
  role: UserRole | null
  isAdmin: boolean
  login: (input: LoginInput) => Promise<Session>
  logout: () => Promise<void>
  /** Re-reads GET /auth/me, e.g. after the user edits their own profile. */
  refresh: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth phải được dùng bên trong <AuthProvider>.')
  return value
}

/** Accepts only in-app paths so ?redirect= cannot send users to another site. */
export function safeRedirect(value: string | null | undefined, fallback = '/'): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return fallback
  if (value === '/login' || value.startsWith('/login?')) return fallback
  return value
}
