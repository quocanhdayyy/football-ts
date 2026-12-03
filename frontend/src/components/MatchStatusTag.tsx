import { Tag, Tooltip } from 'antd'

export type MatchStatus = 'COMPLETE' | 'INCOMPLETE' | 'EXCLUDED'

const META: Record<MatchStatus, { color: string; label: string; hint: string }> = {
  COMPLETE: { color: 'green', label: 'Đủ điểm', hint: 'Đủ dữ liệu có trọng số và qua bộ lọc.' },
  INCOMPLETE: { color: 'orange', label: 'Thiếu dữ liệu', hint: 'Tổng điểm chưa tính được; xem danh sách thiếu.' },
  EXCLUDED: { color: 'red', label: 'Bị loại', hint: 'Không qua điều kiện lọc; xem lý do loại.' },
}

/** Matching result status. INCOMPLETE/EXCLUDED arrive with HTTP 200: they are results, not errors. */
export function MatchStatusTag({ status }: { status: MatchStatus }) {
  const meta = META[status]
  return <Tooltip title={meta.hint}><Tag color={meta.color}>{meta.label}</Tag></Tooltip>
}
