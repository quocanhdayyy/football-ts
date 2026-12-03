import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router'

export const DEFAULT_PAGE_SIZE = 20
export const MAX_PAGE_SIZE = 100 // backend limit
export const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const

const readPositive = (raw: string | null, fallback: number, max = Number.MAX_SAFE_INTEGER) => {
  if (!raw || !/^[0-9]+$/.test(raw)) return fallback
  const value = Number(raw)
  return value >= 1 && value <= max ? value : fallback
}

/**
 * page/pageSize live in the URL (?page=2&pageSize=50) so reload, back button
 * and shared links keep the same page. Invalid values fall back to defaults.
 */
export function usePageParams(defaultPageSize = DEFAULT_PAGE_SIZE) {
  const [params, setParams] = useSearchParams()
  const page = readPositive(params.get('page'), 1)
  const pageSize = readPositive(params.get('pageSize'), defaultPageSize, MAX_PAGE_SIZE)

  const setPage = useCallback((nextPage: number, nextPageSize?: number) => {
    setParams(prev => {
      const next = new URLSearchParams(prev)
      const size = nextPageSize ?? pageSize
      // Changing page size restarts from page 1, otherwise the page may not exist.
      const target = nextPageSize !== undefined && nextPageSize !== pageSize ? 1 : nextPage
      if (target <= 1) next.delete('page'); else next.set('page', String(target))
      if (size === defaultPageSize) next.delete('pageSize'); else next.set('pageSize', String(size))
      return next
    }, { replace: false })
  }, [setParams, pageSize, defaultPageSize])

  /** Call when filters change so the list starts from page 1. */
  const resetPage = useCallback(() => setPage(1), [setPage])

  return useMemo(() => ({ page, pageSize, setPage, resetPage }), [page, pageSize, setPage, resetPage])
}
