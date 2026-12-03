import { useMemo, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '../api/client'
import type { PageMeta, QueryParams } from '../api/types'
import { DEFAULT_PAGE_SIZE, usePageParams } from './usePageParams'

type Paging = { page: number; pageSize: number; setPage: (page: number, pageSize?: number) => void }

function usePagedQuery<T>(key: string, path: string, filters: QueryParams, paging: Paging, enabled: boolean, scope?: unknown) {
  const { page, pageSize } = paging
  const query = useQuery({
    // `scope` separates caches when the path itself carries the ID (e.g. /shortlist-lists/:id/items).
    queryKey: scope === undefined ? [key, 'list', { ...filters, page, pageSize }] : [key, 'list', { ...filters, page, pageSize }, scope],
    queryFn: ({ signal }) => api.get<T[]>(path, { query: { ...filters, page, pageSize }, signal, notify: false }),
    // Keep the old page visible while the next one loads, to avoid the table jumping.
    placeholderData: keepPreviousData,
    enabled,
  })
  const meta: PageMeta = query.data?.meta ?? { page, pageSize, total: 0 }
  return { ...query, ...paging, rows: query.data?.data ?? [], meta }
}

/**
 * GET a paginated backend list (`{ data: T[], meta }`) with page/pageSize in the URL.
 * Use for the main list of a page. `filters` are extra query params and part of the cache key.
 *
 *   const list = usePagedList<Transfer>('transfers', '/transfers', { playerId })
 *   <DataTable rows={list.rows} meta={list.meta} loading={list.isFetching} onPageChange={list.setPage} ... />
 */
export function usePagedList<T>(key: string, path: string, filters: QueryParams = {}, defaultPageSize?: number) {
  const paging = usePageParams(defaultPageSize)
  return usePagedQuery<T>(key, path, filters, paging, true)
}

/** Same as usePagedList but keeps paging in component state: for several tables on one page (tabs). */
export function useLocalPagedList<T>(key: string, path: string, filters: QueryParams = {}, options: { pageSize?: number; enabled?: boolean; scope?: unknown } = {}) {
  const [state, setState] = useState({ page: 1, pageSize: options.pageSize ?? DEFAULT_PAGE_SIZE })
  const paging = useMemo<Paging>(() => ({
    ...state,
    setPage: (page, pageSize) => setState(prev => {
      const size = pageSize ?? prev.pageSize
      return { page: size !== prev.pageSize ? 1 : page, pageSize: size }
    }),
  }), [state])
  return usePagedQuery<T>(key, path, filters, paging, options.enabled ?? true, options.scope)
}
