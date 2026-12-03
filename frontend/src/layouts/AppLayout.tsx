import { useMemo, useState } from 'react'
import { Button, Drawer, Grid, Layout, Menu, Space, Tag, Typography } from 'antd'
import type { MenuProps } from 'antd'
import { Link, Outlet, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../auth/auth-context'
import { activeNavPath, navForRole } from '../app/navigation'
import { NotificationBell } from '../components/NotificationBell'

const { Header, Sider, Content } = Layout

export function AppLayout() {
  const { user, role, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const screens = Grid.useBreakpoint()
  const isDesktop = screens.lg ?? true
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)

  // Menu is rebuilt whenever role changes (e.g. after a 403 triggers /auth/me).
  const items = useMemo<NonNullable<MenuProps['items']>>(() => navForRole(role).map(group => ({
    type: 'group', key: group.key, label: group.label,
    children: group.items.map(item => ({ key: item.path, label: item.label })),
  })), [role])

  const menu = (
    <Menu
      mode="inline"
      items={items}
      selectedKeys={[activeNavPath(location.pathname)]}
      onClick={({ key }) => { setDrawerOpen(false); navigate(key) }}
    />
  )

  const onLogout = async () => {
    setLoggingOut(true)
    try { await logout() } finally { setLoggingOut(false) }
  }

  return (
    <Layout className="app-shell">
      {isDesktop && (
        <Sider width={248} theme="light" className="app-sider">
          <Link className="brand app-brand" to="/overview"><span className="brand-symbol" aria-hidden="true">FT</span><span>Football Transfer</span></Link>
          <nav aria-label="Điều hướng chính">{menu}</nav>
        </Sider>
      )}
      {!isDesktop && (
        <Drawer placement="left" open={drawerOpen} onClose={() => setDrawerOpen(false)} size={260} title="Football Transfer">
          <nav aria-label="Điều hướng chính">{menu}</nav>
        </Drawer>
      )}
      <Layout>
        <Header className="app-header">
          {!isDesktop && <Button onClick={() => setDrawerOpen(true)} aria-label="Mở menu">Menu</Button>}
          <Space className="app-user" size="middle" wrap>
            <NotificationBell />
            <Typography.Text strong>{user?.username}</Typography.Text>
            <Tag color={role === 'ADMIN' ? 'gold' : 'green'}>{role === 'ADMIN' ? 'Admin' : 'Scout'}</Tag>
            <Button onClick={() => { void onLogout() }} loading={loggingOut}>Đăng xuất</Button>
          </Space>
        </Header>
        <Content id="main-content" className="app-content"><Outlet /></Content>
      </Layout>
    </Layout>
  )
}
