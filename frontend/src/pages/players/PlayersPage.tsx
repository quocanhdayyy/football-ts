import { Button, Input, Select, Space, Tag, Typography } from 'antd'
import type { TableColumnsType } from 'antd'
import { Link, useNavigate } from 'react-router'
import { DEFAULT_SEASON, FOOT_LABEL, LEAGUES, POSITIONS, readRouteId } from '../../api/catalog'
import type { Player } from '../../api/catalog'
import { DataTable } from '../../components/DataTable'
import { ClubSelect } from '../../components/EntitySelect'
import { Maybe } from '../../components/EmptyValue'
import { MoneyText } from '../../components/MoneyText'
import { PageHeader } from '../../components/PageHeader'
import { usePagedList } from '../../hooks/usePagedList'
import { useUrlFilters } from '../../hooks/useUrlFilters'
import { ageFrom } from '../../utils/date'

const FILTERS = ['q', 'position', 'league', 'clubId'] as const

export function PositionTags({ player }: { player: Pick<Player, 'position' | 'secondaryPositions'> }) {
  return (
    <Space size={4} wrap>
      <Tag color="green">{player.position}</Tag>
      {player.secondaryPositions.map(code => <Tag key={code}>{code}</Tag>)}
    </Space>
  )
}

const columns: TableColumnsType<Player> = [
  { title: 'Cầu thủ', key: 'name', render: (_, p) => <Link to={`/players/${p.id}`} onClick={e => e.stopPropagation()}>{p.name}</Link> },
  { title: 'Vị trí', key: 'position', render: (_, p) => <PositionTags player={p} /> },
  { title: 'Tuổi', key: 'age', align: 'right', render: (_, p) => <Maybe value={ageFrom(p.dateOfBirth)} /> },
  { title: 'Quốc tịch', dataIndex: 'nationality' },
  { title: 'Giá trị', key: 'marketValue', align: 'right', render: (_, p) => <MoneyText value={p.marketValue} compact /> },
  { title: 'Chân thuận', key: 'foot', render: (_, p) => <Maybe value={p.preferredFoot}>{p.preferredFoot && FOOT_LABEL[p.preferredFoot]}</Maybe> },
  { title: 'Chiều cao', key: 'height', align: 'right', render: (_, p) => <Maybe value={p.height}>{p.height} cm</Maybe> },
]

export function PlayersPage() {
  const navigate = useNavigate()
  const { values, setFilter, clearFilters, active } = useUrlFilters(FILTERS)
  const clubId = readRouteId(values.clubId)
  const list = usePagedList<Player>('players', '/players', values)

  return (
    <div className="page">
      <PageHeader title="Cầu thủ" subtitle="Hồ sơ cầu thủ 5 giải VĐQG. Bấm vào một dòng để xem chi tiết." />
      <Space className="filter-bar" wrap>
        <Input.Search
          key={values.q ?? ''}
          defaultValue={values.q}
          placeholder="Tìm theo tên"
          allowClear
          maxLength={100}
          onSearch={value => setFilter('q', value)}
          style={{ width: 240 }}
        />
        <Select
          value={values.position ?? 'all'}
          onChange={value => setFilter('position', value === 'all' ? null : value)}
          placeholder="Vị trí"
          options={[{ value: 'all', label: 'Tất cả' }, ...POSITIONS.map(code => ({ value: code, label: code }))]}
          style={{ width: 120 }}
        />
        <Select
          value={values.league ?? null}
          onChange={value => setFilter('league', value)}
          placeholder="Giải đấu"
          allowClear
          options={LEAGUES.map(name => ({ value: name, label: name }))}
          style={{ width: 180 }}
        />
        <ClubSelect
          value={clubId ?? null}
          onChange={id => setFilter('clubId', id === null ? null : String(id))}
          placeholder="CLB"
          allowClear
          style={{ width: 220 }}
        />
        {active && <Button onClick={clearFilters}>Xóa bộ lọc</Button>}
      </Space>
      {(values.league || values.clubId) && (
        <Typography.Paragraph type="secondary" className="filter-note">
          {values.league && `Lọc giải theo dữ liệu thi đấu mùa ${DEFAULT_SEASON}.`}
          {values.league && values.clubId && ' '}
          {values.clubId && `Lọc CLB cầu thủ đã thi đấu trong mùa ${DEFAULT_SEASON}; không khẳng định CLB hiện tại.`}
        </Typography.Paragraph>
      )}
      <DataTable<Player>
        columns={columns}
        rows={list.rows}
        rowKey="id"
        meta={list.meta}
        onPageChange={list.setPage}
        loading={list.isFetching}
        error={list.error}
        onRetry={() => { void list.refetch() }}
        emptyText={active ? 'Không có cầu thủ khớp bộ lọc' : 'Chưa có cầu thủ'}
        onRowClick={p => navigate(`/players/${p.id}`)}
      />
    </div>
  )
}
