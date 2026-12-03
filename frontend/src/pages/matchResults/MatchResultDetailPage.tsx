import { useState } from 'react'
import { Alert, Button, Card, Collapse, Descriptions, List, Popconfirm, Space, Typography } from 'antd'
import { Link, useNavigate, useParams } from 'react-router'
import { readRouteId } from '../../api/catalog'
import { STRATEGY_LABEL } from '../../api/matching'
import type { StrategyId } from '../../api/matching'
import { readProsCons, readV3, useDeleteMatchResult, useMatchResult } from '../../api/matchResults'
import { useAuth } from '../../auth/auth-context'
import { DetailState } from '../../components/DetailState'
import { PlayerLink } from '../../components/EntityLinks'
import { MoneyText } from '../../components/MoneyText'
import { PageHeader } from '../../components/PageHeader'
import { RequirementLink } from '../../components/RequirementSelect'
import { ScoreBadge } from '../../components/ScoreBadge'
import { formatDateTime } from '../../utils/date'
import { parseDecimal } from '../../utils/format'
import { AddToShortlistModal } from '../matching/AddToShortlistModal'
import { FinanceSection, Pillar, RiskSection, SquadSection, pct } from '../matching/CriteriaSections'
import { EngineTag } from './MatchResultsPage'

const strategyText = (s: string) => STRATEGY_LABEL[s as StrategyId]?.label ?? (s === 'CONFIG_OR_CUSTOM' ? 'Theo cấu hình / tự đặt trọng số' : s)

export function MatchResultDetailPage() {
  const navigate = useNavigate()
  const { isAdmin } = useAuth()
  const id = readRouteId(useParams().resultId)
  const result = useMatchResult(id)
  const remove = useDeleteMatchResult()
  const [shortlisting, setShortlisting] = useState(false)
  const back = <Link to="/match-results"><Button>← Lịch sử</Button></Link>

  if (id === undefined || !result.data) {
    return (
      <div className="page">{back}<div className="section-gap">
        <DetailState invalidId={id === undefined} isPending={result.isPending} error={result.error}
          onRetry={() => { void result.refetch() }} entity="kết quả chấm điểm" backTo="/match-results" />
      </div></div>
    )
  }
  const r = result.data
  const v3 = readV3(r)
  const prosCons = readProsCons(r.prosCons)
  const snap = v3?.snapshot

  return (
    <div className="page">
      <PageHeader
        title={<Space wrap>Kết quả #{r.id}<ScoreBadge value={r.totalScore} label="Tổng" /></Space>}
        subtitle={<>Cầu thủ <PlayerLink playerId={r.playerId} /> · nhu cầu <RequirementLink requirementId={r.requirementId} /> · chấm lúc {formatDateTime(r.evaluatedAt)}</>}
        extra={
          <Space wrap>
            {back}
            <Button onClick={() => setShortlisting(true)}>+ Shortlist</Button>
            <Link to={`/matching?requirementId=${r.requirementId}`}><Button>Chấm lại</Button></Link>
            <Popconfirm title={`Xóa kết quả #${r.id}?`} okText="Xóa" okButtonProps={{ danger: true }} cancelText="Hủy"
              onConfirm={async () => { await remove.mutateAsync(r.id); navigate('/match-results') }}>
              <Button danger>Xóa</Button>
            </Popconfirm>
          </Space>
        }
      />
      <Alert type="info" showIcon className="section-gap"
        title="Đây là bản lưu: điểm và đầu vào giữ nguyên như lúc chấm. Nếu báo giá, nhu cầu hoặc dữ liệu cầu thủ đã đổi, hãy chấm lại để có kết quả mới." />

      {!v3 && (
        <Alert type="warning" showIcon className="section-gap" title="Kết quả này không phải định dạng Matching V3 nên chỉ hiển thị điểm và dữ liệu thô." />
      )}

      {snap && v3 && (
        <>
          <Card className="section-gap">
            <div className="pillars">
              <Pillar label="Tài chính" score={parseDecimal(r.financialScore)} weight={snap.weights.financial} contribution={v3.criteria.contributions.financial} />
              <Pillar label="Chuyên môn" score={parseDecimal(r.squadScore)} weight={snap.weights.squad} contribution={v3.criteria.contributions.squad} />
              <Pillar label="Rủi ro" score={parseDecimal(r.riskScore)} weight={snap.weights.risk} contribution={v3.criteria.contributions.risk} />
            </div>
          </Card>
          <Card title="Thiết lập lần chấm" className="section-gap">
            <Descriptions size="small" column={{ xs: 1, sm: 2, lg: 3 }} items={[
              { key: 'season', label: 'Mùa', children: snap.season },
              { key: 'strategy', label: 'Chiến lược', children: strategyText(snap.strategy) },
              { key: 'config', label: 'Cấu hình', children: `${snap.config.name} v${snap.config.version}` },
              { key: 'mode', label: 'Dữ liệu', children: snap.options.dataMode === 'PROTOTYPE' ? 'Cho phép ước tính' : 'Chỉ số quan sát' },
              { key: 'tol', label: 'Dung sai phí / lương', children: `${pct(snap.options.feeTolerance)} / ${pct(snap.options.wageTolerance)}` },
              { key: 'engine', label: 'Engine', children: <EngineTag result={r} /> },
              ...(isAdmin ? [{ key: 'owner', label: 'Người chấm', children: `User #${r.userId}` }] : []),
            ]} />
          </Card>
          <Card title="Đầu vào lúc chấm" className="section-gap">
            <Descriptions size="small" bordered column={{ xs: 1, md: 2 }} items={[
              { key: 'budget', label: 'Ngân sách nhu cầu', children: <MoneyText value={snap.requirement.budget} /> },
              { key: 'salaryLimit', label: 'Trần lương', children: <MoneyText value={snap.requirement.salaryLimit} suffix="/năm" /> },
              { key: 'fee', label: 'Báo giá phí', children: snap.quote
                ? <><MoneyText value={snap.quote.estimatedFee} emptyText="Chưa biết" />{snap.quote.feeSource && <Typography.Text type="secondary"> · {snap.quote.feeSource}</Typography.Text>}</>
                : <Typography.Text type="secondary">Không có báo giá</Typography.Text> },
              { key: 'wage', label: 'Báo giá lương', children: snap.quote
                ? <><MoneyText value={snap.quote.expectedSalaryPerYear} emptyText="Chưa biết" suffix="/năm" />{snap.quote.salarySource && <Typography.Text type="secondary"> · {snap.quote.salarySource}</Typography.Text>}</>
                : <Typography.Text type="secondary">Không có báo giá</Typography.Text> },
            ]} />
          </Card>
          <Card className="section-gap">
            <Space orientation="vertical" size="large" className="full-width">
              <FinanceSection criteria={v3.criteria} />
              <SquadSection criteria={v3.criteria} />
              <RiskSection criteria={v3.criteria} />
            </Space>
          </Card>
        </>
      )}

      {!v3 && (
        <Card className="section-gap">
          <Space wrap>
            <ScoreBadge value={r.financialScore} label="F" /><ScoreBadge value={r.squadScore} label="S" /><ScoreBadge value={r.riskScore} label="R" />
          </Space>
        </Card>
      )}

      {(['pros', 'cons', 'warnings'] as const).map(key => prosCons[key].length > 0 && (
        <List key={key} className="section-gap" size="small" bordered header={{ pros: 'Điểm mạnh', cons: 'Điểm yếu', warnings: 'Lưu ý' }[key]}
          dataSource={prosCons[key]} renderItem={item => <List.Item>{item}</List.Item>} />
      ))}

      <Collapse size="small" className="section-gap" items={[{
        key: 'raw', label: 'Dữ liệu thô (JSON)',
        children: <pre className="json-block">{JSON.stringify({ criteriaScores: r.criteriaScores, inputSnapshot: r.inputSnapshot }, null, 2)}</pre>,
      }]} />

      <AddToShortlistModal player={shortlisting ? { id: r.playerId, name: snap?.player.name ?? `Cầu thủ #${r.playerId}` } : null}
        requirementId={r.requirementId} onClose={() => setShortlisting(false)} />
    </div>
  )
}
