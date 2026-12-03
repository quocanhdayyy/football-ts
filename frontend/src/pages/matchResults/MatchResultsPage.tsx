import { Button, Popconfirm, Space, Tag, Tooltip } from 'antd'
import type { TableColumnsType } from 'antd'
import { Link, useNavigate } from 'react-router'
import { readRouteId } from '../../api/catalog'
import { engineVersionOf, useDeleteMatchResult } from '../../api/matchResults'
import type { MatchResult } from '../../api/matchResults'
import { useAuth } from '../../auth/auth-context'
import { DataTable } from '../../components/DataTable'
import { PlayerSelect } from '../../components/EntitySelect'
import { PlayerLink } from '../../components/EntityLinks'
import { PageHeader } from '../../components/PageHeader'
import { RequirementLink, RequirementSelect } from '../../components/RequirementSelect'
import { ScoreBadge } from '../../components/ScoreBadge'
import { usePagedList } from '../../hooks/usePagedList'
import { useUrlFilters } from '../../hooks/useUrlFilters'
import { formatDateTime } from '../../utils/date'

const FILTERS = ['requirementId', 'playerId'] as const
const stop = (e: React.MouseEvent) => e.stopPropagation()

export function EngineTag({ result }: { result: MatchResult }) {
  const version = engineVersionOf(result)
  if (version?.startsWith('matching-v3')) return <Tag>{version.replace('matching-', '')}</Tag>
  return <Tooltip title="Chấm bằng engine cũ; chỉ xem được dữ liệu thô."><Tag color="default">{version ?? 'không rõ'}</Tag></Tooltip>
}

export function MatchResultsPage() {
  const navigate = useNavigate()
  const { isAdmin } = useAuth()
  const { values, setFilter, clearFilters, active } = useUrlFilters(FILTERS)
  const requirementId = readRouteId(values.requirementId)
  const playerId = readRouteId(values.playerId)
  const list = usePagedList<MatchResult>('match-results', '/match-results', {
    ...(requirementId !== undefined ? { requirementId } : {}), ...(playerId !== undefined ? { playerId } : {}),
  })
  const remove = useDeleteMatchResult()

  const columns: TableColumnsType<MatchResult> = [
    { title: 'Thời điểm chấm', key: 'at', render: (_, r) => <Link to={`/match-results/${r.id}`} onClick={stop}>{formatDateTime(r.evaluatedAt)}</Link> },
    { title: 'Cầu thủ', key: 'player', render: (_, r) => <span onClick={stop}><PlayerLink playerId={r.playerId} /></span> },
    { title: 'Nhu cầu', key: 'requirement', render: (_, r) => <span onClick={stop}><RequirementLink requirementId={r.requirementId} /></span> },
    { title: 'Tổng', key: 'total', render: (_, r) => <ScoreBadge value={r.totalScore} /> },
    { title: <Tooltip title="Tài chính">F</Tooltip>, key: 'f', render: (_, r) => <ScoreBadge value={r.financialScore} /> },
    { title: <Tooltip title="Chuyên môn">S</Tooltip>, key: 's', render: (_, r) => <ScoreBadge value={r.squadScore} /> },
    { title: <Tooltip title="Rủi ro">R</Tooltip>, key: 'r', render: (_, r) => <ScoreBadge value={r.riskScore} /> },
    { title: 'Engine', key: 'engine', render: (_, r) => <EngineTag result={r} /> },
    ...(isAdmin ? [{ title: 'Người chấm', key: 'owner', render: (_: unknown, r: MatchResult) => `User #${r.userId}` }] : []),
    {
      title: '', key: 'actions', align: 'right', render: (_, r) => (
        <Space onClick={stop}>
          <Link to={`/match-results/${r.id}`}><Button size="small">Xem</Button></Link>
          <Popconfirm title={`Xóa kết quả #${r.id}?`} description="Chỉ xóa bản lưu; không ảnh hưởng dữ liệu cầu thủ." okText="Xóa" okButtonProps={{ danger: true }} cancelText="Hủy" onConfirm={() => remove.mutateAsync(r.id)}>
            <Button size="small" danger>Xóa</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div className="page">
      <PageHeader title="Lịch sử chấm điểm" subtitle="Các lần chấm đã lưu, giữ nguyên đầu vào tại thời điểm chấm. Mới nhất ở trên." />
      <Space className="filter-bar" wrap>
        <RequirementSelect value={requirementId ?? null} onChange={id => setFilter('requirementId', id === null ? null : String(id))} placeholder="Lọc theo nhu cầu" allowClear style={{ width: 300 }} />
        <PlayerSelect value={playerId ?? null} onChange={id => setFilter('playerId', id === null ? null : String(id))} placeholder="Lọc theo cầu thủ" allowClear style={{ width: 260 }} />
        {active && <Button onClick={clearFilters}>Xóa bộ lọc</Button>}
      </Space>
      <DataTable<MatchResult>
        columns={columns} rows={list.rows} rowKey="id" meta={list.meta} onPageChange={list.setPage}
        loading={list.isFetching} error={list.error} onRetry={() => { void list.refetch() }}
        emptyText={active ? 'Không có kết quả khớp bộ lọc' : 'Chưa lưu kết quả nào. Trong Matching, mở chi tiết một cầu thủ đủ điểm và bấm “Lưu kết quả”.'}
        onRowClick={r => navigate(`/match-results/${r.id}`)}
      />
    </div>
  )
}
