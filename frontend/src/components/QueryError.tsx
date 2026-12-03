import { Alert, Button } from 'antd'

type Props = { error: unknown; onRetry?: () => void }

/** Inline error for a failed query; the message comes from ApiError (backend message). */
export function QueryError({ error, onRetry }: Props) {
  const message = error instanceof Error ? error.message : 'Không tải được dữ liệu.'
  return (
    <Alert
      type="error"
      showIcon
      title={message}
      role="alert"
      action={onRetry && <Button size="small" onClick={onRetry}>Thử lại</Button>}
    />
  )
}
