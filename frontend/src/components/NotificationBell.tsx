import { Badge, Button, Tooltip } from 'antd'
import { useNavigate } from 'react-router'
import { useUnreadCount } from '../api/notifications'
import { useAuth } from '../auth/auth-context'

/** Header button with the unread count. Errors are silent here; the notifications page shows them. */
export function NotificationBell() {
  const navigate = useNavigate()
  const { isAdmin } = useAuth()
  const unread = useUnreadCount()
  const count = unread.data ?? 0
  const button = (
    <Badge count={count} overflowCount={99} size="small">
      <Button onClick={() => navigate('/notifications?unread=true')} aria-label={`Thông báo, ${count} chưa đọc`}>Thông báo</Button>
    </Badge>
  )
  return isAdmin ? <Tooltip title="Admin: số chưa đọc gồm cả thông báo của các tài khoản khác.">{button}</Tooltip> : button
}
