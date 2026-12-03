import { Select, Skeleton } from 'antd'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { api } from '../api/client'
import { useClub } from '../api/catalog'
import { useRequirement } from '../api/scouting'
import type { Requirement } from '../api/scouting'
import { formatMoney } from '../utils/format'

/** First 100 requirements in scope (own; Admin: all). Shared cache with the matching form. */
export function useRequirementOptions(enabled = true) {
  return useQuery({
    queryKey: ['club-requirements', 'list', { page: 1, pageSize: 100 }],
    queryFn: ({ signal }) => api.get<Requirement[]>('/club-requirements', { query: { page: 1, pageSize: 100 }, signal, notify: false }),
    enabled,
  })
}

/** "#3 · CM · Arsenal FC · 18–25 tuổi · NS 30 Tr €" */
export function RequirementLabel({ requirement: r, short = false }: { requirement: Requirement; short?: boolean }) {
  const club = useClub(r.clubId).data
  const base = `#${r.id} · ${r.position} · ${club?.name ?? `CLB #${r.clubId}`}`
  return <>{short ? base : `${base} · ${r.minAge}–${r.maxAge} tuổi · NS ${formatMoney(r.budget, true) ?? '—'}`}</>
}

type SelectProps = {
  value?: number | null
  onChange?: (value: number | null) => void
  placeholder?: string
  allowClear?: boolean
  style?: React.CSSProperties
  id?: string
}

export function RequirementSelect({ value, onChange, placeholder = 'Chọn nhu cầu', ...rest }: SelectProps) {
  const query = useRequirementOptions()
  const rows = query.data?.data ?? []
  return (
    <Select<number>
      {...rest} value={value ?? null} placeholder={placeholder} loading={query.isPending}
      showSearch={{ optionFilterProp: 'search' }} onChange={next => onChange?.(next ?? null)}
      options={rows.map(r => ({ value: r.id, search: `${r.id} ${r.position}`, label: <RequirementLabel requirement={r} short /> }))}
      notFoundContent={query.isError ? 'Không tải được nhu cầu' : 'Không có nhu cầu'}
    />
  )
}

/** Link to a requirement, labelled with position and club. Deleted / out-of-scope → "#id". */
export function RequirementLink({ requirementId }: { requirementId: number | null }) {
  const query = useRequirement(requirementId ?? undefined)
  if (requirementId === null) return <>—</>
  if (query.isPending) return <Skeleton.Input size="small" active />
  return <Link to={`/requirements/${requirementId}`}>{query.data ? <RequirementLabel requirement={query.data} short /> : `Nhu cầu #${requirementId}`}</Link>
}
