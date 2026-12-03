import { Button, Result, Skeleton } from 'antd'
import { Link } from 'react-router'
import { ApiError } from '../api/client'
import { QueryError } from './QueryError'

type Props = {
  isPending: boolean
  error: unknown
  onRetry: () => void
  /** e.g. "cầu thủ"; used in the not-found message. */
  entity: string
  backTo: string
  /** The route param is not a valid ID (e.g. /players/abc): show not-found without calling the API. */
  invalidId?: boolean
}

/**
 * Loading / not-found / error states for a detail page. Returns null when data is ready.
 * 404 also covers "outside your scope": the backend hides records the user may not see.
 */
export function DetailState({ isPending, error, onRetry, entity, backTo, invalidId = false }: Props) {
  if (!invalidId && isPending && !error) return <Skeleton active paragraph={{ rows: 6 }} />
  if (invalidId || (error instanceof ApiError && (error.status === 404 || error.status === 400))) {
    return (
      <Result
        status="404"
        title={`Không tìm thấy ${entity}`}
        subTitle="ID không tồn tại hoặc nằm ngoài phạm vi tài khoản của bạn."
        extra={<Link to={backTo}><Button type="primary">Về danh sách</Button></Link>}
      />
    )
  }
  if (error) return <QueryError error={error} onRetry={onRetry} />
  return null
}
