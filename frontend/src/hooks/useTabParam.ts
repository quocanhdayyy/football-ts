import { useCallback } from 'react'
import { useSearchParams } from 'react-router'

/** Active tab kept in ?tab= so reload/back/shared links reopen the same tab. Unknown values fall back to the first tab. */
export function useTabParam<K extends string>(tabs: readonly K[]) {
  const [params, setParams] = useSearchParams()
  const raw = params.get('tab')
  const first = tabs[0] as K
  const active = (tabs as readonly string[]).includes(raw ?? '') ? raw as K : first
  const setTab = useCallback((tab: string) => {
    setParams(prev => {
      const next = new URLSearchParams(prev)
      if (tab === first) next.delete('tab'); else next.set('tab', tab)
      return next
    }, { replace: true })
  }, [setParams, first])
  return [active, setTab] as const
}
