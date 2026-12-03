import { Alert, Button, Drawer, List, Space, Tooltip } from 'antd'
import { Link } from 'react-router'
import { useSaveEvaluation } from '../../api/matching'
import type { Candidate, MatchingCriteria, PillarWeights } from '../../api/matching'
import { MatchStatusTag } from '../../components/MatchStatusTag'
import { ScoreBadge } from '../../components/ScoreBadge'
import { QUOTE_FIXABLE, excludedLabel, missingLabel } from './labels'
import { FinanceSection, Pillar, RiskSection, SquadSection, num } from './CriteriaSections'

type Props = {
  candidate: Candidate | null
  criteria: MatchingCriteria
  weights: PillarWeights
  onClose: () => void
  onShortlist: (candidate: Candidate) => void
}

export function CandidateDrawer({ candidate, criteria, weights, onClose, onShortlist }: Props) {
  const save = useSaveEvaluation()
  const c = candidate
  const playerId = c?.player.id

  return (
    <Drawer
      open={c !== null} onClose={() => { save.reset(); onClose() }} size="large" destroyOnHidden
      title={c && <Space wrap>{c.player.name}<MatchStatusTag status={c.status} /><ScoreBadge value={c.totalScore} label="Tổng" /></Space>}
      extra={c && (
        <Space>
          <Button onClick={() => onShortlist(c)}>+ Shortlist</Button>
          <Tooltip title={c.status !== 'COMPLETE' ? 'Chỉ lưu được kết quả đủ điểm.' : 'Chấm lại cầu thủ này với cùng tiêu chí và lưu vào lịch sử.'}>
            <Button type="primary" disabled={c.status !== 'COMPLETE'} loading={save.isPending}
              onClick={() => { if (playerId !== undefined) save.mutate({ criteria, playerId }) }}>
              Lưu kết quả
            </Button>
          </Tooltip>
        </Space>
      )}
    >
      {c && (
        <Space orientation="vertical" size="large" className="full-width">
          {save.error && <Alert type="error" showIcon title={save.error.message} />}
          {save.data && (save.data.saved
            ? <Alert type="success" showIcon title={<>Đã lưu kết quả #{save.data.resultId} (tổng {num(save.data.totalScore)}). <Link to={`/match-results/${save.data.resultId}`}>Xem trong lịch sử</Link></>} />
            : <Alert type="warning" showIcon title={`Lần chấm lại ra “${save.data.status}”, nên chưa lưu. Dữ liệu có thể vừa thay đổi; hãy tìm lại.`} />)}

          {c.excluded.length > 0 && (
            <Alert type="error" showIcon title="Bị loại vì" description={<ul className="reason-list">{c.excluded.map(e => <li key={e}>{excludedLabel(e)}</li>)}</ul>} />
          )}
          {c.missing.length > 0 && (
            <Alert type="warning" showIcon title="Còn thiếu dữ liệu (không tính là 0)" description={
              <>
                <ul className="reason-list">{c.missing.map(m => <li key={m}>{missingLabel(m)}</li>)}</ul>
                {c.missing.some(m => QUOTE_FIXABLE.has(m)) && <Link to={`/requirements/${criteria.requirementId}`}>Thêm báo giá cho cầu thủ này →</Link>}
              </>
            } />
          )}

          <div className="pillars">
            <Pillar label="Tài chính" score={c.financialScore} weight={weights.financial} contribution={c.criteria.contributions.financial} />
            <Pillar label="Chuyên môn" score={c.squadScore} weight={weights.squad} contribution={c.criteria.contributions.squad} />
            <Pillar label="Rủi ro" score={c.riskScore} weight={weights.risk} contribution={c.criteria.contributions.risk} />
          </div>

          <FinanceSection criteria={c.criteria} />
          <SquadSection criteria={c.criteria} />
          <RiskSection criteria={c.criteria} />

          {(['pros', 'cons', 'warnings'] as const).map(key => c.prosCons[key].length > 0 && (
            <List key={key} size="small" bordered header={{ pros: 'Điểm mạnh', cons: 'Điểm yếu', warnings: 'Lưu ý' }[key]}
              dataSource={c.prosCons[key]} renderItem={item => <List.Item>{item}</List.Item>} />
          ))}
          <Link to={`/players/${c.player.id}`}>Mở hồ sơ cầu thủ →</Link>
        </Space>
      )}
    </Drawer>
  )
}
