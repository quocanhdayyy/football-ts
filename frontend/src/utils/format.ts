// Backend money fields are Prisma Decimal strings ("70000000.00"); live scores are number | null.
// null always means "unknown" and must never be shown as 0.

const DECIMAL = /^-?[0-9]+(\.[0-9]+)?$/

/** Parses a Decimal string or number for display only; returns null when unknown or invalid. */
export function parseDecimal(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined) return null
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  const trimmed = value.trim()
  if (!DECIMAL.test(trimmed)) return null
  const parsed = Number(trimmed)
  return Number.isFinite(parsed) ? parsed : null
}

const moneyFull = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'EUR', maximumFractionDigits: 2, minimumFractionDigits: 0 })
const moneyCompact = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'EUR', notation: 'compact', maximumFractionDigits: 1, minimumFractionDigits: 0 })
const scoreFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })

/** "70.000.000 €" or, compact, "70,5 Tr €". Returns null when the amount is unknown. */
export function formatMoney(value: string | number | null | undefined, compact = false): string | null {
  const amount = parseDecimal(value)
  if (amount === null) return null
  return (compact ? moneyCompact : moneyFull).format(amount)
}

/** Plain number in Vietnamese format, at most one decimal ("8,4"). Returns null when unknown. */
export function formatNumber(value: string | number | null | undefined): string | null {
  const parsed = parseDecimal(value)
  return parsed === null ? null : scoreFormat.format(parsed)
}

/** Score on the 0–100 scale, one decimal. Returns null when not computable. */
export function formatScore(value: string | number | null | undefined): string | null {
  const score = parseDecimal(value)
  return score === null ? null : scoreFormat.format(score)
}
