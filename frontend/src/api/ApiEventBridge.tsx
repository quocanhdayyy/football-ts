import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { App } from 'antd'
import { subscribeApiEvents } from './client'
import { me } from './auth'
import { sessionStore } from '../auth/session'

const LOGIN_PATH = '/login'
const MAX_TIMEOUT = 2_147_483_647

// Connects the framework-free API client to router, query cache and antd messages.
// Mount once inside BrowserRouter, QueryClientProvider and antd <App>.
export function ApiEventBridge() {
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const { message } = App.useApp()
  const locationRef = useRef(location)
  locationRef.current = location

  useEffect(() => {
    const toLogin = () => {
      // Drop cached data so the next account never sees the previous one's records.
      queryClient.clear()
      const { pathname, search } = locationRef.current
      if (pathname === LOGIN_PATH) return
      const redirect = encodeURIComponent(pathname + search)
      navigate(`${LOGIN_PATH}?redirect=${redirect}`, { replace: true })
    }

    let refreshingRole = false
    const refreshRole = () => {
      if (refreshingRole) return
      refreshingRole = true
      me().catch(() => { /* 401 is handled by the client; others keep the cached user. */ })
        .finally(() => { refreshingRole = false })
    }

    const unsubscribeApi = subscribeApiEvents(event => {
      if (event.type === 'unauthorized') {
        message.warning({ key: 'session-expired', content: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.' })
        toLogin()
      } else if (event.type === 'forbidden') {
        refreshRole()
      } else {
        // 400/403/404/409/413/429/500 and network errors: show the backend message once.
        message.error({ key: event.error.message, content: event.error.message })
      }
    })

    // Sign out locally when expiresAt passes, without waiting for a 401.
    let timer: ReturnType<typeof setTimeout> | undefined
    const schedule = () => {
      clearTimeout(timer)
      const session = sessionStore.get()
      if (!session) return
      const delay = Date.parse(session.expiresAt) - Date.now()
      timer = setTimeout(() => {
        if (sessionStore.get()?.accessToken !== session.accessToken) return
        if (Date.parse(session.expiresAt) > Date.now()) { schedule(); return }
        sessionStore.clear()
        message.warning({ key: 'session-expired', content: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.' })
        toLogin()
      }, Math.min(Math.max(delay, 0), MAX_TIMEOUT))
    }
    schedule()
    const unsubscribeSession = sessionStore.subscribe(schedule)

    return () => {
      unsubscribeApi()
      unsubscribeSession()
      clearTimeout(timer)
    }
  }, [message, navigate, queryClient])

  return null
}
