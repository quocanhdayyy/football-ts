import { Button, Result, Spin } from 'antd'
import { Link, Navigate, Outlet, useLocation } from 'react-router'
import type { UserRole } from '../api/types'
import { useAuth } from './auth-context'

export function FullPageSpinner() {
  return <div className="full-page-center"><Spin size="large" description="Đang kiểm tra phiên đăng nhập…" /></div>
}

/** Signed-in users only; others go to /login and come back afterwards. */
export function RequireAuth() {
  const { status } = useAuth()
  const location = useLocation()
  if (status === 'checking') return <FullPageSpinner />
  if (status === 'anonymous') {
    const redirect = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/login?redirect=${redirect}`} replace />
  }
  return <Outlet />
}

/**
 * Hides screens from roles that cannot use them. This is UX only:
 * the backend still checks every request and answers 403.
 */
export function RequireRole({ roles }: { roles: readonly UserRole[] }) {
  const { role } = useAuth()
  if (!role || !roles.includes(role)) {
    return (
      <Result
        status="403"
        title="Không có quyền truy cập"
        subTitle="Chức năng này dành cho tài khoản Admin."
        extra={<Link to="/overview"><Button type="primary">Về Tổng quan</Button></Link>}
      />
    )
  }
  return <Outlet />
}
