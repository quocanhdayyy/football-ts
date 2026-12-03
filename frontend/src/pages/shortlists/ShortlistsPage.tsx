import { useState } from 'react'
import { Button, Card, Col, Empty, List, Popconfirm, Row, Skeleton, Space, Tag, Tooltip, Typography } from 'antd'
import type { TableColumnsType } from 'antd'
import { Link, useSearchParams } from 'react-router'
import { readRouteId } from '../../api/catalog'
import { ITEMS_KEY, LISTS_KEY, useDeleteShortlistItem, useDeleteShortlistList } from '../../api/shortlists'
import type { ShortlistItem, ShortlistList } from '../../api/shortlists'
import { useAuth } from '../../auth/auth-context'
import { DataTable } from '../../components/DataTable'
import { Maybe } from '../../components/EmptyValue'
import { PlayerLink } from '../../components/EntityLinks'
import { PageHeader } from '../../components/PageHeader'
import { QueryError } from '../../components/QueryError'
import { RequirementLink } from '../../components/RequirementSelect'
import { useLocalPagedList } from '../../hooks/usePagedList'
import { formatDate } from '../../utils/date'
import { ItemEditModal, ListNameModal } from './ShortlistModals'

function ItemsCard({ list }: { list: ShortlistList }) {
  const items = useLocalPagedList<ShortlistItem>(ITEMS_KEY, `/shortlist-lists/${list.id}/items`, {}, { scope: { shortlistId: list.id } })
  const remove = useDeleteShortlistItem()
  const [editing, setEditing] = useState<ShortlistItem | null>(null)

  const columns: TableColumnsType<ShortlistItem> = [
    { title: 'Ưu tiên', dataIndex: 'priority', width: 80, align: 'right' },
    { title: 'Cầu thủ', key: 'player', render: (_, i) => <PlayerLink playerId={i.playerId} /> },
    { title: 'Nhu cầu', key: 'requirement', render: (_, i) => <RequirementLink requirementId={i.requirementId} /> },
    { title: 'Ghi chú', key: 'note', render: (_, i) => <Maybe value={i.note}><Typography.Text className="note-cell">{i.note}</Typography.Text></Maybe> },
    { title: 'Ngày thêm', key: 'createdAt', render: (_, i) => formatDate(i.createdAt) },
    {
      title: '', key: 'actions', align: 'right', render: (_, i) => (
        <Space>
          {i.requirementId !== null && (
            <Tooltip title="Mở Matching với nhu cầu này để chấm lại theo dữ liệu hiện tại">
              <Link to={`/matching?requirementId=${i.requirementId}`}><Button size="small">Chấm lại</Button></Link>
            </Tooltip>
          )}
          <Button size="small" onClick={() => setEditing(i)}>Sửa</Button>
          <Popconfirm title="Bỏ cầu thủ khỏi danh sách?" okText="Bỏ" okButtonProps={{ danger: true }} cancelText="Hủy" onConfirm={() => remove.mutateAsync(i.id)}>
            <Button size="small" danger>Bỏ</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]
  return (
    <Card title={list.name}>
      <DataTable<ShortlistItem>
        columns={columns} rows={items.rows} rowKey="id" meta={items.meta} onPageChange={items.setPage}
        loading={items.isFetching} error={items.error} onRetry={() => { void items.refetch() }}
        emptyText="Danh sách trống. Thêm cầu thủ từ trang Matching hoặc từ kết quả đã lưu."
      />
      <ItemEditModal item={editing} onClose={() => setEditing(null)} />
    </Card>
  )
}

export function ShortlistsPage() {
  const { isAdmin } = useAuth()
  const [params, setParams] = useSearchParams()
  const lists = useLocalPagedList<ShortlistList>(LISTS_KEY, '/shortlist-lists', {}, { pageSize: 50 })
  const removeList = useDeleteShortlistList()
  const [nameModal, setNameModal] = useState<{ open: boolean; list?: ShortlistList | undefined }>({ open: false })

  const wanted = readRouteId(params.get('list') ?? undefined)
  const selected = lists.rows.find(l => l.id === wanted) ?? lists.rows[0]
  const select = (id: number) => setParams(prev => { const next = new URLSearchParams(prev); next.set('list', String(id)); return next })

  return (
    <div className="page">
      <PageHeader
        title="Shortlist"
        subtitle={isAdmin ? 'Admin thấy danh sách của mọi tài khoản.' : 'Các cầu thủ bạn đã chọn theo dõi, gom theo danh sách.'}
        extra={<Button type="primary" onClick={() => setNameModal({ open: true })}>+ Tạo danh sách</Button>}
      />
      <Row gutter={16}>
        <Col xs={24} lg={7}>
          <Card title="Danh sách" className="section-gap">
            {lists.isPending && <Skeleton active />}
            {lists.isError && <QueryError error={lists.error} onRetry={() => { void lists.refetch() }} />}
            {lists.isSuccess && lists.rows.length === 0 && <Empty description="Chưa có danh sách. Thêm cầu thủ từ Matching sẽ tự tạo danh sách mặc định." />}
            {lists.rows.length > 0 && (
              <List<ShortlistList>
                dataSource={lists.rows}
                pagination={lists.meta.total > lists.meta.pageSize ? { current: lists.meta.page, pageSize: lists.meta.pageSize, total: lists.meta.total, onChange: lists.setPage, size: 'small' } : false}
                renderItem={l => (
                  <List.Item
                    className={`shortlist-list-item${l.id === selected?.id ? ' is-active' : ''}`} onClick={() => select(l.id)}
                    actions={[
                      <Button key="rename" size="small" type="text" onClick={e => { e.stopPropagation(); setNameModal({ open: true, list: l }) }}>Đổi tên</Button>,
                      <Tooltip key="delete" title={l._count.items > 0 ? 'Bỏ hết cầu thủ trước khi xóa danh sách' : undefined}>
                        <span onClick={e => e.stopPropagation()}>
                          <Popconfirm title={`Xóa danh sách “${l.name}”?`} okText="Xóa" okButtonProps={{ danger: true }} cancelText="Hủy" onConfirm={() => removeList.mutateAsync(l.id)}>
                            <Button size="small" type="text" danger disabled={l._count.items > 0}>Xóa</Button>
                          </Popconfirm>
                        </span>
                      </Tooltip>,
                    ]}
                  >
                    <List.Item.Meta
                      title={<Space size={4} wrap>{l.name}{l.defaultOwnerId !== null && <Tag>Mặc định</Tag>}</Space>}
                      description={`${l._count.items} cầu thủ${isAdmin ? ` · User #${l.userId}` : ''}`}
                    />
                  </List.Item>
                )}
              />
            )}
          </Card>
        </Col>
        <Col xs={24} lg={17}>
          <div className="section-gap">
            {selected ? <ItemsCard key={selected.id} list={selected} /> : lists.isSuccess && <Card><Empty description="Chọn hoặc tạo một danh sách" /></Card>}
          </div>
        </Col>
      </Row>
      <ListNameModal open={nameModal.open} list={nameModal.list} onClose={() => setNameModal({ open: false })} onSaved={saved => { if (!nameModal.list) select(saved.id) }} />
    </div>
  )
}
