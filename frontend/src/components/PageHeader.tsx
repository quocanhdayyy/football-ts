import type { ReactNode } from 'react'
import { Typography } from 'antd'

type Props = { title: ReactNode; subtitle?: ReactNode; extra?: ReactNode }

/** Standard page title row: title + optional description on the left, actions on the right. */
export function PageHeader({ title, subtitle, extra }: Props) {
  return (
    <div className="page-header">
      <div className="page-header-text">
        <Typography.Title level={2}>{title}</Typography.Title>
        {subtitle && <Typography.Paragraph type="secondary">{subtitle}</Typography.Paragraph>}
      </div>
      {extra && <div className="page-header-extra">{extra}</div>}
    </div>
  )
}
