// Backend date-only columns arrive as ISO strings at UTC midnight; read them in UTC
// so a user in another timezone never sees the previous day.

const dateFormat = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' })
const dateTimeFormat = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' })

const parse = (value: string | null | undefined) => {
  if (!value) return null
  const time = Date.parse(value)
  return Number.isFinite(time) ? new Date(time) : null
}

/** "01/07/2026"; null when missing/invalid. */
export function formatDate(value: string | null | undefined): string | null {
  const date = parse(value)
  return date ? dateFormat.format(date) : null
}

/** Timestamps (createdAt, verifiedAt) in the viewer's local time. */
export function formatDateTime(value: string | null | undefined): string | null {
  const date = parse(value)
  return date ? dateTimeFormat.format(date) : null
}

/** Full years between date of birth and `at` (default today), by UTC calendar date. */
export function ageFrom(dateOfBirth: string | null | undefined, at: Date = new Date()): number | null {
  const dob = parse(dateOfBirth)
  if (!dob) return null
  let age = at.getUTCFullYear() - dob.getUTCFullYear()
  const beforeBirthday = at.getUTCMonth() < dob.getUTCMonth()
    || (at.getUTCMonth() === dob.getUTCMonth() && at.getUTCDate() < dob.getUTCDate())
  if (beforeBirthday) age -= 1
  return age >= 0 ? age : null
}

/** Whole days from start to end (or today when end is null). */
export function daysBetween(start: string, end: string | null): number | null {
  const from = parse(start), to = end ? parse(end) : new Date()
  if (!from || !to) return null
  return Math.max(0, Math.round((to.getTime() - from.getTime()) / 86_400_000))
}
