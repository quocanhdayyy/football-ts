import { Tooltip, Typography } from 'antd'
import { formatMoney } from '../utils/format'

type Props = {
  /** Decimal string from the API, or a number. null/undefined = unknown. */
  value: string | number | null | undefined
  /** "70,5 Tr €" with the exact amount in a tooltip. */
  compact?: boolean
  /** Text for unknown amounts; never shown as 0. */
  emptyText?: string
  /** Optional unit after the amount, e.g. "/năm" for salary. */
  suffix?: string
}

export function MoneyText({ value, compact = false, emptyText = 'Chưa có', suffix }: Props) {
  const full = formatMoney(value)
  if (full === null) return <Typography.Text type="secondary">{emptyText}</Typography.Text>
  const text = (compact ? formatMoney(value, true) : full) + (suffix ?? '')
  return compact
    ? <Tooltip title={full + (suffix ?? '')}><span className="money-text">{text}</span></Tooltip>
    : <span className="money-text">{text}</span>
}
