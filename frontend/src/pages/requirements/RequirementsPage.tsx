import { useState } from 'react'
import { Button, Popconfirm, Select, Space, Tag } from 'antd'
import type { TableColumnsType } from 'antd'
import { Link, useNavigate } from 'react-router'
import { POSITIONS } from '../../api/catalog'
import { REQUIREMENTS_KEY, useDeleteRequirement } from '../../api/scouting'
import type { Requirement } from '../../api/scouting'
import { useAuth } from '../../auth/auth-context'
import { DataTable } from '../../components/DataTable'
import { ClubSelect } from '../../components/EntitySelect'
import { ClubLink } from '../../components/EntityLinks'
import { MoneyText } from '../../components/MoneyText'
import { PageHeader } from '../../components/PageHeader'
import { usePagedList } from '../../hooks/usePagedList'
import { useUrlFilters } from '../../hooks/useUrlFilters'
import { readRouteId } from '../../api/catalog'
import { RequirementFormModal } from './RequirementFormModal'

const FILTERS = ['clubId', 'position'] as const
const stop = (e: React.MouseEvent) => e.stopPropagation()

export function RequirementsPage() {
  const navigate = useNavigate()
  const { isAdmin } = useAuth()
  const { values, setFilter, clearFilters, active } = useUrlFilters(FILTERS)
  const clubId = readRouteId(values.clubId)
  const list = usePagedList<Requirement>(REQUIREMENTS_KEY, '/club-requirements', {
    ...(clubId !== undefined ? { clubId } : {}), ...(values.position ? { position: values.position } : {}),
  })
  const remove = useDeleteRequirement()
  const [editing, setEditing] = useState<Requirement | undefined>()
  const [formOpen, setFormOpen] = useState(false)

  const openForm = (row?: Requirement) => { setEditing(row); setFormOpen(true) }

  const columns: TableColumnsType<Requirement> = [
    { title: 'ID', dataIndex: 'id', width: 70 },
    { title: 'CLB cần tuyển', key: 'club', render: (_, r) => <span onClick={stop}><ClubLink clubId={r.clubId} /></span> },
    { title: 'Vị trí', key: 'position', render: (_, r) => <Tag color="blue">{r.position}</Tag> },
    { title: 'Tuổi', key: 'age', render: (_, r) => `${r.minAge}–${r.maxAge}` },
    { title: 'Ngân sách', key: 'budget', align: 'right', render: (_, r) => <MoneyText value={r.budget} compact /> },
    { title: 'Trần lương', key: 'salary', align: 'right', render: (_, r) => <MoneyText value={r.salaryLimit} compact suffix="/năm" /> },
    { title: 'Ưu tiên', dataIndex: 'priority', align: 'right' },
    ...(isAdmin ? [{ title: 'Người tạo', key: 'owner', render: (_: unknown, r: Requirement) => `User #${r.userId}` }] : []),
    {
      title: '', key: 'actions', align: 'right', render: (_, r) => (
        <Space onClick={stop}>
          <Link to={`/requirements/${r.id}`}><Button size="small">Báo giá</Button></Link>
          <Button size="small" onClick={() => openForm(r)}>Sửa</Button>
          <Popconfirm
            title={`Xóa nhu cầu #${r.id}?`} description="Không xóa được nếu nhu cầu đã có báo giá, shortlist hoặc kết quả matching."
            okText="Xóa" okButtonProps={{ danger: true }} cancelText="Hủy" onConfirm={() => remove.mutateAsync(r.id)}
          >
            <Button size="small" danger>Xóa</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div className="page">
      <PageHeader
        title="Nhu cầu CLB"
        subtitle={isAdmin ? 'Admin thấy nhu cầu của mọi tài khoản. Mỗi nhu cầu thuộc CLB cần tuyển; Matching tìm cầu thủ từ mọi CLB trong dữ liệu.' : 'Chọn CLB cần tuyển và nhập mức phí, trần lương của họ. Matching tìm cầu thủ từ mọi CLB trong dữ liệu.'}
        extra={<Button type="primary" onClick={() => openForm()}>+ Tạo nhu cầu</Button>}
      />
      <Space className="filter-bar" wrap>
        <ClubSelect
          value={clubId ?? null} onChange={id => setFilter('clubId', id === null ? null : String(id))}
          placeholder="Lọc CLB cần tuyển" allowClear style={{ width: 260 }}
        />
        <Select
          value={values.position ?? null} onChange={value => setFilter('position', value)} placeholder="Vị trí" allowClear
          options={POSITIONS.map(p => ({ value: p, label: p }))} style={{ width: 120 }}
        />
        {active && <Button onClick={clearFilters}>Xóa bộ lọc</Button>}
      </Space>
      <DataTable<Requirement>
        columns={columns} rows={list.rows} rowKey="id" meta={list.meta} onPageChange={list.setPage}
        loading={list.isFetching} error={list.error} onRetry={() => { void list.refetch() }}
        emptyText={active ? 'Không có nhu cầu khớp bộ lọc' : 'Chưa có nhu cầu nào. Bấm “Tạo nhu cầu” để bắt đầu.'}
        onRowClick={r => navigate(`/requirements/${r.id}`)}
      />
      <RequirementFormModal
        open={formOpen} requirement={editing} onClose={() => setFormOpen(false)}
        onSaved={saved => { if (!editing) navigate(`/requirements/${saved.id}`) }}
      />
    </div>
  )
}
