import type { ReactNode } from 'react'
import { Typography } from 'antd'

/** Renders `children` or a muted placeholder when the value is null/undefined/empty. Never coerces null to 0. */
export function Maybe({ value, children, empty = '—' }: { value: unknown; children?: ReactNode; empty?: string }) {
  if (value === null || value === undefined || value === '') return <Typography.Text type="secondary">{empty}</Typography.Text>
  return <>{children ?? String(value)}</>
}
