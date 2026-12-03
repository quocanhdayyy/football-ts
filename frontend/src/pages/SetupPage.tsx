import { useQuery } from '@tanstack/react-query'
import { Button, Card, Space, Tag, Typography } from 'antd'
import { Link } from 'react-router'
import { env } from '../config/env'

const { Title, Paragraph, Text } = Typography

type Health = { status: 'success'; message: string }

// Public connectivity check only. Authenticated API client is the next setup step.
async function checkHealth(signal: AbortSignal): Promise<Health> {
  let response: Response
  try {
    response = await fetch(`${env.apiBase}/health`, { signal, headers: { Accept: 'application/json' } })
  } catch (error) {
    if (signal.aborted) throw error
    throw new Error('Không kết nối được backend. Hãy kiểm tra BE đang chạy và VITE_API_BASE đúng cổng.')
  }
  if (!response.ok) throw new Error(`Backend trả HTTP ${response.status}. Hãy kiểm tra địa chỉ API.`)
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('Địa chỉ hiện tại không trả API JSON. Có thể bạn đang gọi nhầm ứng dụng hoặc cổng.')
  }
  let value: unknown
  try { value = await response.json() } catch { throw new Error('Backend trả JSON không hợp lệ.') }
  if (!value || typeof value !== 'object' || !('status' in value) || value.status !== 'success'
    || !('message' in value) || typeof value.message !== 'string') {
    throw new Error('Response chưa khớp API health của Football Transfer.')
  }
  return value as Health
}

export function SetupPage() {
  const health = useQuery({ queryKey: ['public-health', env.apiBase], queryFn: ({ signal }) => checkHealth(signal) })
  const status = health.isFetching ? 'Đang kiểm tra' : health.isError ? 'Chưa kết nối' : 'Đã kết nối'

  return (
    <div className="setup-page">
      <header className="setup-header">
        <Link className="brand" to="/" aria-label="Football Transfer, trang chủ">
          <span className="brand-symbol" aria-hidden="true">FT</span>
          <span>Football Transfer</span>
        </Link>
        <Tag color="green">Môi trường phát triển</Tag>
      </header>
      <main id="main-content" className="setup-main">
        <section className="intro" aria-labelledby="setup-title">
          <Text className="eyebrow">FRONTEND WORKSPACE</Text>
          <Title id="setup-title" level={1}>Khung frontend<br />đã sẵn sàng.</Title>
          <Paragraph className="intro-copy">
            Nền tảng để xây dựng ứng dụng tuyển trạch và hỗ trợ chuyển nhượng.
            Các thư viện đã được kết nối; màn hình nghiệp vụ sẽ triển khai ở các bước tiếp theo.
          </Paragraph>
          <div className="pitch" aria-hidden="true"><span /><i /></div>
        </section>

        <section className="foundation-grid" aria-label="Các phần đã cấu hình">
          <Card title="Ứng dụng">
            <Text strong>React + TypeScript + Vite</Text>
            <Paragraph>Chạy local, kiểm tra kiểu dữ liệu và build cho production.</Paragraph>
          </Card>
          <Card title="Điều hướng & dữ liệu">
            <Text strong>React Router + TanStack Query</Text>
            <Paragraph>Router và QueryClientProvider đã được gắn ở gốc ứng dụng.</Paragraph>
          </Card>
          <Card title="Giao diện">
            <Text strong>Ant Design</Text>
            <Paragraph>Có sẵn theme chung, tiếng Việt và component để xây form, bảng, drawer.</Paragraph>
          </Card>
        </section>

        <Card className="connection-card" title="Kết nối backend">
          <div className="connection-content">
            <div className="connection-info">
              <Space wrap>
                <Tag color={health.isFetching ? 'processing' : health.isError ? 'orange' : 'green'}>{status}</Tag>
                <Text type="secondary">API công khai · GET /health</Text>
              </Space>
              <Paragraph className="api-address"><Text code>{env.apiBase}</Text></Paragraph>
              {health.isError
                ? <Paragraph role="alert" type="danger">{health.error.message}</Paragraph>
                : <Paragraph aria-live="polite">{health.isFetching ? 'Đang kiểm tra địa chỉ API đã cấu hình…' : health.data?.message}</Paragraph>}
            </div>
            <Button type="primary" loading={health.isFetching} onClick={() => { void health.refetch() }}>
              Kiểm tra kết nối
            </Button>
          </div>
          <Text type="secondary">Đổi địa chỉ tại frontend/.env.local rồi khởi động lại Vite. Trang này công khai để kiểm tra kết nối; đăng nhập tại /login.</Text>
        </Card>
      </main>
      <footer className="setup-footer">Football Transfer System <span>Setup · API client · Auth · Các màn hình nghiệp vụ</span></footer>
    </div>
  )
}
