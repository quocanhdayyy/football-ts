import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import * as authApi from '../api/auth'
import { sessionStore } from './session'
import { AuthContext } from './auth-context'
import type { AuthContextValue, AuthStatus } from './auth-context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const session = useSyncExternalStore(sessionStore.subscribe, sessionStore.get, sessionStore.get)
  // A stored token may have been revoked (password change, logout elsewhere): verify once on startup.
  const [verified, setVerified] = useState(() => sessionStore.get() === null)

  useEffect(() => {
    if (verified) return
    const controller = new AbortController()
    authApi.me(controller.signal)
      .catch(() => { /* 401 clears the session in the client; offline keeps the cached user. */ })
      .finally(() => { if (!controller.signal.aborted) setVerified(true) })
    return () => { controller.abort() }
  }, [verified])

  const login = useCallback(async (input: Parameters<typeof authApi.login>[0]) => {
    queryClient.clear()
    const result = await authApi.login(input)
    setVerified(true)
    return result
  }, [queryClient])

  const logout = useCallback(async () => {
    await authApi.logout()
    queryClient.clear()
    navigate('/login', { replace: true })
  }, [navigate, queryClient])

  const refresh = useCallback(async () => { await authApi.me() }, [])

  const value = useMemo<AuthContextValue>(() => {
    const status: AuthStatus = !verified ? 'checking' : session ? 'authenticated' : 'anonymous'
    const user = session?.user ?? null
    return {
      status, session, user, role: user?.role ?? null, isAdmin: user?.role === 'ADMIN',
      login, logout, refresh,
    }
  }, [verified, session, login, logout, refresh])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
