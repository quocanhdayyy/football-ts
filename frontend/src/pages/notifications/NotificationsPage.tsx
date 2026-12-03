import { useState } from 'react'
import { Button, Card, Empty, List, Pagination, Popconfirm, Segmented, Skeleton, Space, Tag, Tooltip, Typography } from 'antd'
import { NOTIFICATIONS_KEY, NOTIFICATION_TYPE, useDeleteNotification, useMarkManyRead, useMarkNotification } from '../../api/notifications'
import type { Notification } from '../../api/notifications'
import { useAuth } from '../../auth/auth-context'
import { PlayerLink } from '../../components/EntityLinks'
import { PageHeader } from '../../components/PageHeader'
import { QueryError } from '../../components/QueryError'
import { usePagedList } from '../../hooks/usePagedList'
import { PAGE_SIZE_OPTIONS } from '../../hooks/usePageParams'
import { useUrlFilters } from '../../hooks/useUrlFilters'
import { formatDateTime } from '../../utils/date'
import { CreateNotificationModal } from './CreateNotificationModal'

type View = 'all' | 'true' | 'false'

export function NotificationsPage() {
  const { isAdmin } = useAuth()
  const { values, setFilter } = useUrlFilters(['unread'] as const)
  const view: View = values.unread === 'true' || values.unread === 'false' ? values.unread : 'all'
  const list = usePagedList<Notification>(NOTIFICATIONS_KEY, '/notifications', view === 'all' ? {} : { unread: view })
  const mark = useMarkNotification()
  const markMany = useMarkManyRead()
  const remove = useDeleteNotification()
  const [expanded, setExpanded] = useState<Set<number>>(new Set())
  const [creating, setCreating] = useState(false)

  const unreadOnPage = list.rows.filter(n => n.readAt === null).map(n => n.id)
  const toggle = (n: Notification) => {
    setExpanded(prev => { const next = new Set(prev); if (next.has(n.id)) next.delete(n.id); else next.add(n.id); return next })
    // Opening an unread notification marks it as read, except in the "Chưa đọc" view
    // where it would vanish from the list while being read.
    if (n.readAt === null && !expanded.has(n.id) && view !== 'true') mark.mutate({ id: n.id, isRead: true })
  }

  return (
    <div className="page">
      <PageHeader
        title="Thông báo"
        subtitle={isAdmin ? 'Admin thấy thông báo của mọi tài khoản.' : 'Biến động về hợp đồng, giá trị và chấn thương của cầu thủ.'}
        extra={isAdmin && <Button type="primary" onClick={() => setCreating(true)}>+ Gửi thông báo</Button>}
      />
      <Space className="filter-bar" wrap>
        <Segmented<View>
          value={view} onChange={v => setFilter('unread', v === 'all' ? null : v)}
          options={[{ value: 'all', label: 'Tất cả' }, { value: 'true', label: 'Chưa đọc' }, { value: 'false', label: 'Đã đọc' }]}
        />
        <Button disabled={unreadOnPage.length === 0} loading={markMany.isPending} onClick={() => markMany.mutate(unreadOnPage)}>
          Đánh dấu đã đọc ({unreadOnPage.length} trên trang này)
        </Button>
      </Space>
      <Card>
        {list.isPending && <Skeleton active paragraph={{ rows: 6 }} />}
        {list.isError && list.rows.length === 0 && <QueryError error={list.error} onRetry={() => { void list.refetch() }} />}
        {list.isSuccess && list.rows.length === 0 && (
          <Empty description={view === 'true' ? 'Không có thông báo chưa đọc' : 'Chưa có thông báo'} />
        )}
        {list.rows.length > 0 && (
          <List<Notification>
            loading={list.isFetching && !list.isPending} dataSource={list.rows} rowKey="id"
            renderItem={n => {
              const unread = n.readAt === null
              const type = NOTIFICATION_TYPE[n.type] ?? { label: n.type, color: 'default' }
              return (
                <List.Item
                  className={`notification-item${unread ? ' is-unread' : ''}`}
                  actions={[
                    <Button key="read" size="small" type="link" onClick={() => mark.mutate({ id: n.id, isRead: unread })}>
                      {unread ? 'Đã đọc' : 'Chưa đọc'}
                    </Button>,
                    <Popconfirm key="delete" title="Xóa thông báo này?" okText="Xóa" okButtonProps={{ danger: true }} cancelText="Hủy" onConfirm={() => remove.mutateAsync(n.id)}>
                      <Button size="small" type="link" danger>Xóa</Button>
                    </Popconfirm>,
                  ]}
                >
                  <List.Item.Meta
                    title={
                      <Space size={6} wrap>
                        {unread && <Tooltip title="Chưa đọc"><span className="unread-dot" aria-label="Chưa đọc" /></Tooltip>}
                        <Typography.Link onClick={() => toggle(n)} strong={unread}>{n.title}</Typography.Link>
                        <Tag color={type.color}>{type.label}</Tag>
                      </Space>
                    }
                    description={
                      <Space orientation="vertical" size={2} className="full-width">
                        <Typography.Paragraph className="notification-content" ellipsis={expanded.has(n.id) ? false : { rows: 2 }}>
                          {n.content}
                        </Typography.Paragraph>
                        <Typography.Text type="secondary" className="notification-meta">
                          {formatDateTime(n.createdAt)}
                          {n.playerId !== null && <> · <PlayerLink playerId={n.playerId} /></>}
                          {isAdmin && ` · gửi User #${n.userId}`}
                          {!unread && n.readAt && ` · đã đọc ${formatDateTime(n.readAt)}`}
                        </Typography.Text>
                      </Space>
                    }
                  />
                </List.Item>
              )
            }}
          />
        )}
        {list.meta.total > 0 && (
          <Pagination
            className="section-gap" align="end" current={list.meta.page} pageSize={list.meta.pageSize} total={list.meta.total}
            showSizeChanger pageSizeOptions={[...PAGE_SIZE_OPTIONS]} onChange={list.setPage}
            showTotal={(total, [from, to]) => `${from}–${to} / ${total}`}
          />
        )}
      </Card>
      {isAdmin && <CreateNotificationModal open={creating} onClose={() => setCreating(false)} />}
    </div>
  )
}
