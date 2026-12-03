import { Button, Input, Select, Space } from 'antd'
import type { TableColumnsType } from 'antd'
import { Link, useNavigate } from 'react-router'
import { LEAGUES } from '../../api/catalog'
import type { Club } from '../../api/catalog'
import { DataTable } from '../../components/DataTable'
import { Maybe } from '../../components/EmptyValue'
import { PageHeader } from '../../components/PageHeader'
import { usePagedList } from '../../hooks/usePagedList'
import { useUrlFilters } from '../../hooks/useUrlFilters'

const FILTERS = ['q', 'country', 'league'] as const

const columns: TableColumnsType<Club> = [
  { title: 'Câu lạc bộ', key: 'name', render: (_, c) => <Link to={`/clubs/${c.id}`} onClick={e => e.stopPropagation()}>{c.name}</Link> },
  { title: 'Giải đấu', dataIndex: 'league' },
  { title: 'Quốc gia', dataIndex: 'country' },
  { title: 'Thành lập', key: 'foundedYear', align: 'right', render: (_, c) => <Maybe value={c.foundedYear} /> },
]

export function ClubsPage() {
  const navigate = useNavigate()
  const { values, setFilter, clearFilters, active } = useUrlFilters(FILTERS)
  const list = usePagedList<Club>('clubs', '/clubs', values)

  return (
    <div className="page">
      <PageHeader title="Câu lạc bộ" subtitle="Bấm vào một CLB để xem hợp đồng và chuyển nhượng liên quan." />
      <Space className="filter-bar" wrap>
        <Input.Search
          key={`q-${values.q ?? ''}`} defaultValue={values.q} placeholder="Tìm theo tên" allowClear maxLength={100}
          onSearch={value => setFilter('q', value)} style={{ width: 240 }}
        />
        <Input.Search
          key={`country-${values.country ?? ''}`} defaultValue={values.country} placeholder="Quốc gia" allowClear maxLength={100}
          onSearch={value => setFilter('country', value)} style={{ width: 180 }}
        />
        <Select
          value={values.league ?? null} onChange={value => setFilter('league', value)} placeholder="Giải đấu" allowClear
          options={LEAGUES.map(name => ({ value: name, label: name }))} style={{ width: 180 }}
        />
        {active && <Button onClick={clearFilters}>Xóa bộ lọc</Button>}
      </Space>
      <DataTable<Club>
        columns={columns} rows={list.rows} rowKey="id" meta={list.meta} onPageChange={list.setPage}
        loading={list.isFetching} error={list.error} onRetry={() => { void list.refetch() }}
        emptyText={active ? 'Không có CLB khớp bộ lọc' : 'Chưa có CLB'}
        onRowClick={c => navigate(`/clubs/${c.id}`)}
      />
    </div>
  )
}
