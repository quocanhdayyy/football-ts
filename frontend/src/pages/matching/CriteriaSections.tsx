import { Descriptions, Empty, Space, Table, Tag, Tooltip, Typography } from 'antd'
import type { Criteria, MetricExplanation } from '../../api/matching'
import { MoneyText } from '../../components/MoneyText'
import { ScoreBadge } from '../../components/ScoreBadge'
import { formatDate } from '../../utils/date'
import { formatNumber, formatScore } from '../../utils/format'
import { FEE_BASIS } from './labels'

// Explanation blocks for one scored player. Used by the live Matching drawer and by saved results
// (MatchResult.criteriaScores has the same shape for V3 runs).

export const pct = (value: number | null | undefined) => value === null || value === undefined ? '—' : `${formatNumber(value * 100)}%`
export const num = (value: number | null | undefined) => formatScore(value ?? null) ?? '—'

export function Pillar({ label, score, weight, contribution }: { label: string; score: number | null; weight: number; contribution: number | null }) {
  return (
    <div className="pillar">
      <Typography.Text type="secondary">{label} · trọng số {pct(weight)}</Typography.Text>
      <div><ScoreBadge value={score} /></div>
      <Typography.Text type="secondary" className="pillar-note">
        {weight === 0 ? 'Không tính' : contribution === null ? 'Chưa đóng góp được' : `Đóng góp ${num(contribution)} điểm`}
      </Typography.Text>
    </div>
  )
}

const METRIC_STATUS: Record<string, { label: string; color: string }> = {
  OBSERVED: { label: 'Quan sát', color: 'green' }, DERIVED: { label: 'Suy ra', color: 'blue' },
  ESTIMATED: { label: 'Ước tính', color: 'orange' }, MISSING: { label: 'Thiếu', color: 'default' },
}

export function FinanceSection({ criteria }: { criteria: Criteria }) {
  const f = criteria.financial
  const allowed = (a: boolean | null) => a === null ? null : a ? <Tag color="green">Trong giới hạn</Tag> : <Tag color="red">Vượt quá dung sai</Tag>
  return (
    <Descriptions title="Tài chính" bordered size="small" column={1} items={[
      { key: 'fee', label: 'Phí chuyển nhượng', children: (
        <Space orientation="vertical" size={0}>
          <span><MoneyText value={f.inputs.fee} emptyText="Chưa biết" /> {allowed(f.fee.allowed)}</span>
          <Typography.Text type="secondary">
            Cơ sở: {FEE_BASIS[f.feeBasis] ?? f.feeBasis}{f.feeSource && ` · nguồn: ${f.feeSource}`}{f.feeValuedAt && ` · định giá ngày ${formatDate(f.feeValuedAt)}`}
          </Typography.Text>
          <Typography.Text type="secondary">= {pct(f.fee.ratio)} ngân sách <MoneyText value={f.inputs.budget} compact /> · điểm {num(f.scores.fee)}</Typography.Text>
        </Space>
      ) },
      { key: 'salary', label: 'Lương dự kiến', children: (
        <Space orientation="vertical" size={0}>
          <span><MoneyText value={f.inputs.wage} emptyText="Chưa biết" suffix="/năm" /> {allowed(f.salary.allowed)}</span>
          {f.salarySource && <Typography.Text type="secondary">Nguồn: {f.salarySource}</Typography.Text>}
          <Typography.Text type="secondary">= {pct(f.salary.ratio)} trần lương <MoneyText value={f.inputs.salaryLimit} compact /> · điểm {num(f.scores.salary)}</Typography.Text>
        </Space>
      ) },
      { key: 'contract', label: 'Hợp đồng còn lại', children: f.inputs.contractYears === null
        ? <Typography.Text type="secondary">Chưa rõ (không có đúng 1 hợp đồng đang hiệu lực)</Typography.Text>
        : `${formatNumber(f.inputs.contractYears)} năm · điểm ${num(f.scores.contract)}` },
    ]} />
  )
}

export function SquadSection({ criteria }: { criteria: Criteria }) {
  const s = criteria.squad
  const chosen = s.chosen
  const rows = chosen && s.metrics
    ? Object.entries(chosen.weights).filter(([, w]) => w > 0).map(([metric, weight]) => ({ metric, weight, ...(s.metrics![metric] ?? null) } as { metric: string; weight: number } & Partial<MetricExplanation>))
    : []
  return (
    <div>
      <Typography.Title level={5}>Chuyên môn</Typography.Title>
      {!chosen
        ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa chấm được vai trò nào (xem phần còn thiếu)." />
        : (
          <Space orientation="vertical" className="full-width">
            <span>
              Vai trò hợp nhất: <b>{chosen.roleName}</b> <ScoreBadge value={chosen.score} />
              {chosen.capApplied && <Tooltip title={`Điểm bị chặn ở ${num(chosen.cap)} do số phút thi đấu (trước chặn ${num(chosen.beforeCap)}).`}><Tag color="orange">Bị chặn theo phút</Tag></Tooltip>}
              {chosen.estimatedWeight > 0 && <Tag color="orange">{pct(chosen.estimatedWeight)} trọng số từ số ước tính</Tag>}
            </span>
            <Table
              size="small" pagination={false} rowKey="metric" scroll={{ x: 'max-content' }} dataSource={rows}
              columns={[
                { title: 'Chỉ số', dataIndex: 'metric' },
                { title: 'Trọng số', key: 'w', align: 'right', render: (_, r) => pct(r.weight) },
                { title: 'Giá trị', key: 'raw', align: 'right', render: (_, r) => formatNumber(r.raw ?? null) ?? '—' },
                { title: 'Bách phân vị', key: 'p', align: 'right', render: (_, r) => r.percentile === undefined ? '—' : <Tooltip title={`So với ${r.referenceCount} cầu thủ cùng nhóm`}>{num(r.percentile)}</Tooltip> },
                { title: 'Nguồn số', key: 'status', render: (_, r) => r.status ? <Tag color={METRIC_STATUS[r.status]?.color ?? 'default'}>{METRIC_STATUS[r.status]?.label ?? r.status}</Tag> : '—' },
              ]}
            />
          </Space>
        )}
    </div>
  )
}

export function RiskSection({ criteria }: { criteria: Criteria }) {
  const r = criteria.risk
  return (
    <Descriptions title="Rủi ro" bordered size="small" column={1} items={[
      { key: 'injury', label: 'Chấn thương', children: (
        <Space orientation="vertical" size={0}>
          <span>
            <ScoreBadge value={r.injury.score} /> {r.injury.estimated && <Tag color="orange">Tạm tính, chưa xác minh</Tag>}
            {r.injury.ongoing && <Tag color="red">Đang chấn thương</Tag>}
          </span>
          <Typography.Text type="secondary">
            {formatNumber(r.injury.weightedDays)} ngày nghỉ có trọng số trong 24 tháng ({r.injury.window.from} → {r.injury.window.through})
            {r.injury.covered ? ' · hồ sơ đã xác minh' : ' · hồ sơ chưa xác minh đủ 24 tháng'}
          </Typography.Text>
        </Space>
      ) },
      { key: 'resale', label: 'Giá trị bán lại', children: (
        <Space orientation="vertical" size={0}>
          <ScoreBadge value={r.resale.score} />
          <Typography.Text type="secondary">
            Tuổi khi bán: {r.resale.futureAge ?? '—'} (điểm {num(r.resale.ageScore)}) · xu hướng giá: điểm {num(r.resale.price.score)}
            {r.resale.price.source && ` · nguồn ${r.resale.price.source}`}
          </Typography.Text>
        </Space>
      ) },
    ]} />
  )
}
