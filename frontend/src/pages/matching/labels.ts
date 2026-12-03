// Human-readable explanations for engine codes in `missing` / `excluded`.
// Unknown codes fall back to the raw code so nothing is silently hidden.

const EXCLUDED: Record<string, string> = {
  feeAboveTolerance: 'Phí vượt ngân sách (kể cả dung sai)',
  wageAboveTolerance: 'Lương vượt trần lương (kể cả dung sai)',
  ageOutsideRange: 'Tuổi ngoài khoảng lọc',
  preferredFootMismatch: 'Chân thuận không khớp',
  minutesBelowMinimum: 'Số phút thi đấu dưới mức tối thiểu',
  leagueOutsideScope: 'Không thi đấu ở giải đã chọn',
  positionNotEligible: 'Vị trí không phù hợp nhóm vai trò cần tìm',
  roleScoreBelowMinimum: 'Điểm vai trò dưới mức tối thiểu',
}

const MISSING: Record<string, string> = {
  feeForEligibility: 'Chưa có phí chuyển nhượng (báo giá)',
  wageForEligibility: 'Chưa có lương dự kiến (báo giá)',
  age: 'Chưa có ngày sinh',
  preferredFoot: 'Chưa có chân thuận',
  seasonStats: 'Không có thống kê mùa này',
  leagueMembership: 'Chưa rõ giải thi đấu',
  'financial.fee': 'Điểm phí: thiếu phí',
  'financial.salary': 'Điểm lương: thiếu lương dự kiến',
  'financial.contract': 'Điểm hợp đồng: chưa rõ hợp đồng còn bao lâu',
  'risk.injuryCoverage24Months': 'Chưa xác minh lịch sử chấn thương 24 tháng',
  'risk.injuryBodyRegion': 'Có chấn thương chưa ghi vùng cơ thể',
  'risk.marketValues': 'Chưa có lịch sử định giá',
  'risk.valuationSourceAmbiguous': 'Định giá đến từ nhiều nguồn, chưa chọn nguồn',
  'risk.marketValues24MonthsMinimumPoints': 'Không đủ số lần định giá trong 24 tháng',
  'risk.marketValueSixMonthAnchors': 'Thiếu định giá ở các mốc 6 tháng',
  'risk.marketValueDistinctDates': 'Các lần định giá trùng ngày',
  'risk.age': 'Chưa có tuổi để tính giá trị bán lại',
}

const METRIC_REASON: Record<string, string> = {
  MISSING_METRIC: 'chưa có số liệu',
  INSUFFICIENT_REFERENCE: 'không đủ cầu thủ tham chiếu',
  NO_PLAYING_MINUTES: 'chưa thi đấu phút nào',
  UNKNOWN_POSITION: 'chưa rõ vị trí',
}

export const excludedLabel = (code: string) => EXCLUDED[code] ?? code

/** "squad.POACHER.xgPer90:MISSING_METRIC" → "Vai trò POACHER: thiếu xgPer90 (chưa có số liệu)". */
export function missingLabel(code: string): string {
  const known = MISSING[code]
  if (known) return known
  const squad = /^squad\.([A-Z_]+)\.([A-Za-z0-9]+):([A-Z_]+)$/.exec(code)
  if (squad) return `Vai trò ${squad[1]}: thiếu ${squad[2]} (${METRIC_REASON[squad[3]!] ?? squad[3]})`
  return code
}

/** Missing items the scout can fix from the requirement page (quotes). */
export const QUOTE_FIXABLE = new Set(['feeForEligibility', 'wageForEligibility', 'financial.fee', 'financial.salary'])

export const FEE_BASIS: Record<string, string> = {
  REQUIREMENT_QUOTE: 'Báo giá của nhu cầu',
  VERIFIED_FREE_AGENT_TODAY: 'Cầu thủ tự do đã xác minh (phí 0)',
  MARKET_VALUE_ESTIMATE: 'Ước tính từ giá trị thị trường',
  UNKNOWN: 'Chưa biết',
}
