import { useEffect } from 'react'
import { Empty, Table } from 'antd'
import type { TableProps } from 'antd'
import type { PageMeta } from '../api/types'
import { PAGE_SIZE_OPTIONS } from '../hooks/usePageParams'
import { QueryError } from './QueryError'

type Props<T> = {
  columns: NonNullable<TableProps<T>['columns']>
  rows: readonly T[]
  rowKey: keyof T & string | ((row: T) => string | number)
  /** Backend `meta`. Omit for lists the backend does not paginate (client-side paging is used). */
  meta?: PageMeta
  onPageChange?: (page: number, pageSize: number) => void
  loading?: boolean
  error?: unknown
  onRetry?: () => void
  emptyText?: string
  onRowClick?: (row: T) => void
}

/**
 * antd Table wired to server pagination `meta { page, pageSize, total }`.
 * Pages are 1-based like the backend. Errors render inline instead of an empty table.
 */
export function DataTable<T extends object>({
  columns, rows, rowKey, meta, onPageChange, loading = false, error, onRetry,
  emptyText = 'Chưa có dữ liệu', onRowClick,
}: Props<T>) {
  const lastPage = meta ? Math.max(1, Math.ceil(meta.total / meta.pageSize)) : 1

  // After deleting the last row of the last page (or a stale ?page=99 link), jump back to the last real page.
  useEffect(() => {
    if (meta && onPageChange && !loading && rows.length === 0 && meta.total > 0 && meta.page > lastPage) {
      onPageChange(lastPage, meta.pageSize)
    }
  }, [meta, onPageChange, loading, rows.length, lastPage])

  if (error && rows.length === 0) return <QueryError error={error} {...(onRetry ? { onRetry } : {})} />

  return (
    <Table<T>
      className="data-table"
      columns={columns}
      dataSource={rows as T[]}
      rowKey={rowKey}
      loading={loading}
      scroll={{ x: 'max-content' }}
      locale={{ emptyText: <Empty description={emptyText} /> }}
      {...(onRowClick ? { onRow: (row: T) => ({ onClick: () => onRowClick(row), className: 'data-table-clickable' }) } : {})}
      pagination={meta
        ? {
            current: meta.page,
            pageSize: meta.pageSize,
            total: meta.total,
            showSizeChanger: true,
            pageSizeOptions: [...PAGE_SIZE_OPTIONS],
            showTotal: (total, [from, to]) => `${from}–${to} / ${total}`,
            ...(onPageChange ? { onChange: onPageChange } : {}),
          }
        : { pageSize: 20, hideOnSinglePage: true, showTotal: total => `${total} dòng` }}
    />
  )
}
