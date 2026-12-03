import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router'

/**
 * List filters kept in the URL (?q=...&position=CB) next to page/pageSize.
 * Changing a filter drops `page` so results start from page 1.
 */
export function useUrlFilters<K extends string>(keys: readonly K[]) {
  const [params, setParams] = useSearchParams()
  const joined = keys.join('|')

  const values = useMemo(() => {
    const out = {} as Record<K, string | undefined>
    for (const key of joined.split('|') as K[]) out[key] = params.get(key)?.trim() || undefined
    return out
  }, [params, joined])

  const setFilter = useCallback((key: K, value: string | null | undefined) => {
    setParams(prev => {
      const next = new URLSearchParams(prev)
      const clean = value?.trim()
      if (clean) next.set(key, clean); else next.delete(key)
      next.delete('page')
      return next
    })
  }, [setParams])

  const clearFilters = useCallback(() => {
    setParams(prev => {
      const next = new URLSearchParams(prev)
      for (const key of joined.split('|')) next.delete(key)
      next.delete('page')
      return next
    })
  }, [setParams, joined])

  const active = Object.values(values).some(Boolean)
  return { values, setFilter, clearFilters, active }
}
