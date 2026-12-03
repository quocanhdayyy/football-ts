import { Alert, Descriptions, Empty, Skeleton, Space, Tag, Tooltip } from 'antd'
import type { TableColumnsType } from 'antd'
import { CONTRACT_STATUS, RELIABILITY, REGISTRATION, TRANSFER_TYPE, useVerification } from '../../api/catalog'
import type { Contract, Injury, PlayerStats, Reliability, Transfer, Valuation } from '../../api/catalog'
import { DataTable } from '../../components/DataTable'
import { Maybe } from '../../components/EmptyValue'
import { ClubLink, PlayerLink } from '../../components/EntityLinks'
import { MoneyText } from '../../components/MoneyText'
import { QueryError } from '../../components/QueryError'
import { useLocalPagedList } from '../../hooks/usePagedList'
import { daysBetween, formatDate, formatDateTime } from '../../utils/date'
import { formatNumber } from '../../utils/format'

// Read-only tabs shared by player and club detail pages.
// Each tab owns its own query and paging; tabs mount only when opened, so data loads lazily.

type TableProps<T> = { columns: TableColumnsType<T>; list: ReturnType<typeof useLocalPagedList<T>>; empty: string }
function TabTable<T extends { id: number }>({ columns, list, empty }: TableProps<T>) {
  return (
    <DataTable<T>
      columns={columns} rows={list.rows} rowKey="id" meta={list.meta} onPageChange={list.setPage}
      loading={list.isFetching} error={list.error} onRetry={() => { void list.refetch() }} emptyText={empty}
    />
  )
}

/** Nullable stat column: observed value, else the labelled estimate, else "—". */
function StatCell({ row, field }: { row: PlayerStats; field: 'tacklesWon' | 'interceptions' | 'keyPasses' }) {
  const observed = row[field]
  if (observed !== null) return <>{observed}</>
  const estimated = row.estimate?.values[field]
  if (typeof estimated === 'number') {
    return (
      <Tooltip title={`Ước tính (${row.estimate?.method ?? 'không rõ phương pháp'}), không phải số quan sát.`}>
        <span>{formatNumber(estimated)} <Tag color="orange" className="estimate-tag">ƯT</Tag></span>
      </Tooltip>
    )
  }
  return <Maybe value={null} />
}

const statsColumns: TableColumnsType<PlayerStats> = [
  { title: 'Mùa', dataIndex: 'season', fixed: 'left' },
  { title: 'Trận', dataIndex: 'appearances', align: 'right' },
  { title: 'Phút', dataIndex: 'minutesPlayed', align: 'right' },
  { title: 'Bàn', dataIndex: 'goals', align: 'right' },
  { title: 'Kiến tạo', dataIndex: 'assists', align: 'right' },
  { title: 'Thẻ vàng/đỏ', key: 'cards', align: 'right', render: (_, s) => `${s.yellowCards} / ${s.redCards}` },
  { title: 'Tắc bóng', key: 'tacklesWon', align: 'right', render: (_, s) => <StatCell row={s} field="tacklesWon" /> },
  { title: 'Cắt bóng', key: 'interceptions', align: 'right', render: (_, s) => <StatCell row={s} field="interceptions" /> },
  { title: 'Chuyền quyết định', key: 'keyPasses', align: 'right', render: (_, s) => <StatCell row={s} field="keyPasses" /> },
  { title: 'Chuyền chính xác', key: 'passAccuracy', align: 'right', render: (_, s) => <Maybe value={s.passAccuracy}>{s.passAccuracy}%</Maybe> },
]
export function StatsTab({ playerId }: { playerId: number }) {
  const list = useLocalPagedList<PlayerStats>('player-stats', '/player-stats', { playerId })
  return <TabTable columns={statsColumns} list={list} empty="Chưa có thống kê thi đấu" />
}

const contractColumns: TableColumnsType<Contract> = [
  { title: 'CLB', key: 'club', render: (_, c) => <ClubLink clubId={c.clubId} /> },
  { title: 'Bắt đầu', key: 'start', render: (_, c) => formatDate(c.startDate) },
  { title: 'Kết thúc', key: 'end', render: (_, c) => formatDate(c.endDate) },
  { title: 'Lương/năm', key: 'salary', align: 'right', render: (_, c) => <MoneyText value={c.salaryPerYear} /> },
  { title: 'Phí giải phóng', key: 'release', align: 'right', render: (_, c) => <MoneyText value={c.releaseClause} emptyText="Không có/chưa rõ" /> },
  { title: 'Trạng thái', key: 'status', render: (_, c) => <Tag color={CONTRACT_STATUS[c.status].color}>{CONTRACT_STATUS[c.status].label}</Tag> },
]
export function ContractsTab({ filter }: { filter: { playerId: number } | { clubId: number } }) {
  const list = useLocalPagedList<Contract>('contracts', '/contracts', filter)
  const columns = 'clubId' in filter
    ? [{ title: 'Cầu thủ', key: 'player', render: (_: unknown, c: Contract) => <PlayerLink playerId={c.playerId} /> }, ...contractColumns.slice(1)]
    : contractColumns
  return <TabTable columns={columns} list={list} empty="Chưa có dữ liệu hợp đồng" />
}

const injuryColumns: TableColumnsType<Injury> = [
  { title: 'Chấn thương', dataIndex: 'injuryType' },
  { title: 'Vùng cơ thể', key: 'bodyRegion', render: (_, i) => <Maybe value={i.bodyRegion} /> },
  { title: 'Từ ngày', key: 'start', render: (_, i) => formatDate(i.startDate) },
  { title: 'Đến ngày', key: 'end', render: (_, i) => i.endDate ? formatDate(i.endDate) : <Tag color="orange">Chưa ghi nhận ngày kết thúc</Tag> },
  { title: 'Số ngày', key: 'days', align: 'right', render: (_, i) => <Maybe value={daysBetween(i.startDate, i.endDate)} /> },
]
export function InjuriesTab({ playerId }: { playerId: number }) {
  const list = useLocalPagedList<Injury>('injury-history', '/injury-history', { playerId })
  return <TabTable columns={injuryColumns} list={list} empty="Không có bản ghi chấn thương (chưa chắc là chưa từng chấn thương — xem tab Xác minh)" />
}

export function ReliabilityTag({ value }: { value: Reliability }) {
  return <Tag color={RELIABILITY[value].color}>{RELIABILITY[value].label}</Tag>
}
const transferColumns: TableColumnsType<Transfer> = [
  { title: 'Ngày', key: 'date', render: (_, t) => formatDate(t.transferDate) },
  { title: 'Từ', key: 'from', render: (_, t) => <ClubLink clubId={t.fromClubId} emptyText="Không rõ / tự do" /> },
  { title: 'Đến', key: 'to', render: (_, t) => <ClubLink clubId={t.toClubId} /> },
  { title: 'Hình thức', key: 'type', render: (_, t) => TRANSFER_TYPE[t.type] },
  { title: 'Phí', key: 'fee', align: 'right', render: (_, t) => <MoneyText value={t.fee} emptyText="Chưa biết" /> },
  { title: 'Độ tin cậy', key: 'reliability', render: (_, t) => <ReliabilityTag value={t.reliability} /> },
  { title: 'Nguồn', key: 'source', render: (_, t) => <Maybe value={t.source} /> },
]
export function TransfersTab({ filter }: { filter: { playerId: number } | { clubId: number } }) {
  const list = useLocalPagedList<Transfer>('transfers', '/transfers', filter)
  const columns = 'clubId' in filter
    ? [{ title: 'Cầu thủ', key: 'player', render: (_: unknown, t: Transfer) => <PlayerLink playerId={t.playerId} /> }, ...transferColumns]
    : transferColumns
  return <TabTable columns={columns} list={list} empty="Chưa có thương vụ chuyển nhượng" />
}

const valuationColumns: TableColumnsType<Valuation> = [
  { title: 'Ngày định giá', key: 'valuedAt', render: (_, v) => formatDate(v.valuedAt) },
  { title: 'Giá trị', key: 'value', align: 'right', render: (_, v) => <MoneyText value={v.marketValue} /> },
  { title: 'Nguồn', dataIndex: 'source' },
  { title: 'Độ tin cậy', key: 'reliability', render: (_, v) => <ReliabilityTag value={v.reliability} /> },
]
export function ValuationsTab({ playerId }: { playerId: number }) {
  const list = useLocalPagedList<Valuation>('market-value-history', '/market-value-history', { playerId })
  return <TabTable columns={valuationColumns} list={list} empty="Chưa có lịch sử định giá" />
}

export function VerificationTab({ playerId }: { playerId: number }) {
  const query = useVerification(playerId)
  if (query.isPending) return <Skeleton active />
  if (query.isError) return <QueryError error={query.error} onRetry={() => { void query.refetch() }} />
  const v = query.data
  if (!v) return <Empty description="Chưa có hồ sơ xác minh. Engine sẽ coi lịch sử chấn thương và tình trạng đăng ký là chưa kiểm chứng." />
  return (
    <Space orientation="vertical" size="large" className="full-width">
      <Descriptions title="Lịch sử chấn thương" bordered column={1} size="small" items={[
        {
          key: 'range', label: 'Phạm vi đã đối chiếu',
          children: v.injuryCoveredFrom
            ? `${formatDate(v.injuryCoveredFrom)} → ${formatDate(v.injuryCoveredThrough)}`
            : <Maybe value={null} empty="Chưa xác minh" />,
        },
        { key: 'source', label: 'Nguồn', children: <Maybe value={v.injurySource} /> },
        { key: 'at', label: 'Xác minh lúc', children: <Maybe value={formatDateTime(v.injuryVerifiedAt)} /> },
      ]} />
      <Descriptions title="Tình trạng đăng ký" bordered column={1} size="small" items={[
        { key: 'status', label: 'Trạng thái', children: REGISTRATION[v.registrationStatus] },
        { key: 'asOf', label: 'Tính đến ngày', children: <Maybe value={formatDate(v.registrationAsOf)} /> },
        { key: 'source', label: 'Nguồn', children: <Maybe value={v.registrationSource} /> },
        { key: 'at', label: 'Xác minh lúc', children: <Maybe value={formatDateTime(v.registrationVerifiedAt)} /> },
      ]} />
      <Alert type="info" showIcon title="Xác nhận chỉ đúng tại thời điểm ghi nhận; không bảo đảm tình trạng hiện tại." />
    </Space>
  )
}
