import { Tag, Tooltip } from 'antd'
import { formatScore, parseDecimal } from '../utils/format'

// Backend lists a pillar as a "pro" from 70/100; below 50 is shown as weak.
export const SCORE_GOOD = 70
export const SCORE_FAIR = 50

type Props = {
  /** 0–100. Live Matching gives number | null; saved MatchResult gives Decimal strings. */
  value: number | string | null | undefined
  /** Prefix such as "F", "S", "R" or "Tổng". */
  label?: string
  /** Why the score is missing, e.g. from `missing` / `excluded`. */
  missingReason?: string
}

export function scoreLevel(score: number): 'good' | 'fair' | 'weak' {
  return score >= SCORE_GOOD ? 'good' : score >= SCORE_FAIR ? 'fair' : 'weak'
}
const COLORS = { good: 'green', fair: 'gold', weak: 'red' } as const

export function ScoreBadge({ value, label, missingReason }: Props) {
  const score = parseDecimal(value)
  const prefix = label ? `${label} ` : ''
  if (score === null) {
    // null = not computable (missing data / excluded); never render as 0.
    return (
      <Tooltip title={missingReason ?? 'Chưa đủ dữ liệu để tính điểm'}>
        <Tag className="score-badge" variant="outlined">{prefix}—</Tag>
      </Tooltip>
    )
  }
  return <Tag className="score-badge" color={COLORS[scoreLevel(score)]}>{prefix}{formatScore(score)}</Tag>
}
