import { Button, Space, Tabs, Tag, Tooltip, Typography } from 'antd'
import type { TableColumnsType } from 'antd'
import { Link } from 'react-router'
import { GROUPS } from '../../api/matching'
import type { Candidate, Paging, ResultGroup, SearchResult } from '../../api/matching'
import { DataTable } from '../../components/DataTable'
import { ClubLink } from '../../components/EntityLinks'
import { ScoreBadge } from '../../components/ScoreBadge'
import { formatDateTime } from '../../utils/date'
import { formatScore } from '../../utils/format'
import { excludedLabel, missingLabel } from './labels'

type Props = {
  result: SearchResult
  tab: ResultGroup
  onTabChange: (tab: ResultGroup) => void
  paging: Paging
  onPageChange: (group: ResultGroup, page: number, pageSize: number) => void
  loading: boolean
  onOpen: (candidate: Candidate) => void
  onShortlist: (candidate: Candidate) => void
}

const TAB_LABEL: Record<ResultGroup, string> = { ranked: 'Xếp hạng', incomplete: 'Thiếu dữ liệu', excluded: 'Bị loại' }
const EMPTY: Record<ResultGroup, string> = {
  ranked: 'Chưa có ai đủ dữ liệu và qua bộ lọc. Xem tab Thiếu dữ liệu để biết cần bổ sung gì.',
  incomplete: 'Không có ứng viên thiếu dữ liệu',
  excluded: 'Không có ứng viên bị loại',
}

/** Up to two reasons inline, the full list in a tooltip. */
function Reasons({ codes, label, color }: { codes: string[]; label: (code: string) => string; color: string }) {
  if (!codes.length) return <Typography.Text type="secondary">—</Typography.Text>
  const shown = codes.slice(0, 2)
  return (
    <Tooltip title={<ul className="reason-list">{codes.map(c => <li key={c}>{label(c)}</li>)}</ul>}>
      <Space size={4} wrap>
        {shown.map(c => <Tag key={c} color={color}>{label(c)}</Tag>)}
        {codes.length > 2 && <Tag>+{codes.length - 2}</Tag>}
      </Space>
    </Tooltip>
  )
}

export function MatchingResults({ result, tab, onTabChange, paging, onPageChange, loading, onOpen, onShortlist }: Props) {
  const counts: Record<ResultGroup, number> = {
    ranked: result.meta.pagination.ranked.total, incomplete: result.meta.incompleteCount, excluded: result.meta.excludedCount,
  }
  const stop = (e: React.MouseEvent) => e.stopPropagation()

  const player: TableColumnsType<Candidate> = [
    { title: 'Cầu thủ', key: 'player', render: (_, c) => <Link to={`/players/${c.player.id}`} onClick={stop}>{c.player.name}</Link> },
    { title: 'CLB hiện tại', key: 'currentClub', render: (_, c) => <span onClick={stop}><ClubLink clubId={c.player.currentClubId} emptyText="Chưa rõ / tự do" /></span> },
    { title: 'Vị trí', key: 'position', render: (_, c) => c.player.position },
    { title: 'Tuổi', key: 'age', align: 'right', render: (_, c) => c.player.age ?? '—' },
  ]
  const pillars: TableColumnsType<Candidate> = [
    { title: <Tooltip title="Tài chính">F</Tooltip>, key: 'f', render: (_, c) => <ScoreBadge value={c.financialScore} /> },
    { title: <Tooltip title="Chuyên môn (vai trò)">S</Tooltip>, key: 's', render: (_, c) => <ScoreBadge value={c.squadScore} /> },
    { title: <Tooltip title="Rủi ro (cao = an toàn)">R</Tooltip>, key: 'r', render: (_, c) => <ScoreBadge value={c.riskScore} /> },
  ]
  const role: TableColumnsType<Candidate>[number] = {
    title: 'Vai trò hợp nhất', key: 'role',
    render: (_, c) => c.criteria.squad.chosen ? `${c.criteria.squad.chosen.roleName} (${formatScore(c.criteria.squad.chosen.score) ?? '—'})` : '—',
  }
  const actions: TableColumnsType<Candidate>[number] = {
    title: '', key: 'actions', align: 'right',
    render: (_, c) => (
      <Space onClick={stop}>
        <Button size="small" onClick={() => onOpen(c)}>Chi tiết</Button>
        <Button size="small" onClick={() => onShortlist(c)}>+ Shortlist</Button>
      </Space>
    ),
  }
  const columns: Record<ResultGroup, TableColumnsType<Candidate>> = {
    ranked: [
      { title: '#', key: 'rank', width: 50, render: (_, c) => c.rank },
      ...player,
      { title: 'Tổng', key: 'total', render: (_, c) => <ScoreBadge value={c.totalScore} /> },
      ...pillars, role, actions,
    ],
    incomplete: [...player, ...pillars, { title: 'Còn thiếu', key: 'missing', render: (_, c) => <Reasons codes={c.missing} label={missingLabel} color="orange" /> }, actions],
    excluded: [...player, ...pillars, { title: 'Lý do loại', key: 'excluded', render: (_, c) => <Reasons codes={c.excluded} label={excludedLabel} color="red" /> }, actions],
  }

  const page = result.meta.pagination[tab]
  return (
    <>
      <Typography.Paragraph type="secondary" className="run-info">
        Mùa {result.season} · {result.meta.totalCandidates} ứng viên được xét · cấu hình “{result.config.name}” v{result.config.version} ·{' '}
        {result.options.dataMode === 'PROTOTYPE' ? 'cho phép số ước tính' : 'chỉ số quan sát'} · chấm lúc {formatDateTime(result.evaluatedAt)}
        {result.meta.rankedCount > result.meta.topN && ` · ${result.meta.rankedCount} người đủ điểm, hiển thị top ${result.meta.topN}`}
      </Typography.Paragraph>
      <Tabs
        activeKey={tab} onChange={key => onTabChange(key as ResultGroup)}
        items={GROUPS.map(g => ({ key: g, label: `${TAB_LABEL[g]} (${counts[g]})` }))}
      />
      <DataTable<Candidate>
        columns={columns[tab]} rows={result[tab]} rowKey={c => c.player.id}
        meta={{ page: page.page, pageSize: paging[tab].pageSize, total: page.total }}
        onPageChange={(p, size) => onPageChange(tab, p, size)} loading={loading}
        emptyText={EMPTY[tab]} onRowClick={onOpen}
      />
    </>
  )
}
