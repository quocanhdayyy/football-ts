import { useEffect, useState } from 'react'
import { Alert, Button, Form, Input } from 'antd'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import { ApiError } from '../api/client'
import type { LoginInput } from '../api/types'
import { safeRedirect, useAuth } from '../auth/auth-context'
import { FullPageSpinner } from '../auth/guards'
import footballOverview from '../assets/football-overview.jpg'

export function LoginPage() {
  const { status, login } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const redirect = safeRedirect(params.get('redirect'), '/overview')
  const welcomePath = redirect === '/' || redirect === '/overview' ? '/' : `/?next=${encodeURIComponent(redirect)}`
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [lockedFor, setLockedFor] = useState(0)

  // 429: backend sends Retry-After seconds; keep the button disabled until then.
  useEffect(() => {
    if (lockedFor <= 0) return
    const timer = setTimeout(() => setLockedFor(seconds => seconds - 1), 1000)
    return () => clearTimeout(timer)
  }, [lockedFor])

  if (status === 'checking') return <FullPageSpinner />
  if (status === 'authenticated' && !submitting) return <Navigate to={welcomePath} replace />

  const onFinish = async (values: LoginInput) => {
    setError(null)
    setSubmitting(true)
    try {
      await login({ email: values.email.trim(), password: values.password })
      navigate(welcomePath, { replace: true })
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message)
        if (err.status === 429) setLockedFor(Math.max(1, Number(err.retryAfter) || 60))
      } else {
        setError('Không đăng nhập được. Vui lòng thử lại.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const minutes = Math.ceil(lockedFor / 60)
  return (
    <main className="login-page">
      <section className="login-showcase" aria-label="Giới thiệu Football Transfer">
        <img className="login-showcase-image" src={footballOverview} alt="" />
        <div className="login-showcase-shade" aria-hidden="true" />
        <div className="login-showcase-content">
          <div className="login-showcase-brand"><span className="brand-symbol" aria-hidden="true">FT</span><span>Football Transfer</span></div>
          <div>
            <span className="login-showcase-kicker">DỮ LIỆU · TUYỂN TRẠCH · CHUYỂN NHƯỢNG</span>
            <h1>Chọn cầu thủ phù hợp cho bước đi tiếp theo.</h1>
            <p>Từ hồ sơ cầu thủ đến nhu cầu CLB và danh sách ứng viên, mọi thông tin cần thiết nằm trong một hệ thống.</p>
          </div>
          <span className="login-showcase-footnote">FOOTBALL TRANSFER SYSTEM</span>
        </div>
      </section>

      <section className="login-panel" aria-labelledby="login-title">
        <div className="login-form-wrap">
          <span className="login-panel-kicker">CHÀO MỪNG TRỞ LẠI</span>
          <h2 id="login-title">Đăng nhập</h2>
          <p className="login-panel-description">Nhập thông tin tài khoản để tiếp tục vào hệ thống tuyển trạch.</p>
          {error && <Alert className="login-alert" type="error" showIcon title={error} role="alert" />}
          <Form<LoginInput> layout="vertical" requiredMark={false} onFinish={values => { void onFinish(values) }} disabled={submitting}>
            <Form.Item name="email" label="Email" rules={[
              { required: true, message: 'Nhập email.' },
              { type: 'email', message: 'Email không hợp lệ.' },
              { max: 100, message: 'Email tối đa 100 ký tự.' },
            ]}>
              <Input size="large" placeholder="ten@clb.com" autoComplete="username" inputMode="email" autoFocus />
            </Form.Item>
            <Form.Item name="password" label="Mật khẩu" rules={[
              { required: true, message: 'Nhập mật khẩu.' },
              { max: 128, message: 'Mật khẩu tối đa 128 ký tự.' },
            ]}>
              <Input.Password size="large" placeholder="Nhập mật khẩu" autoComplete="current-password" />
            </Form.Item>
            <Button className="login-submit" type="primary" htmlType="submit" block size="large" loading={submitting} disabled={lockedFor > 0}>
              {lockedFor > 0 ? `Thử lại sau ${minutes} phút` : 'Đăng nhập'}
            </Button>
          </Form>
          <p className="login-account-note">Tài khoản được quản trị viên cấp cho từng người dùng.</p>
        </div>
      </section>
    </main>
  )
}
