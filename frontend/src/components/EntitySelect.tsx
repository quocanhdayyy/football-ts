import { useMemo, useState } from 'react'
import { Select } from 'antd'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '../api/client'
import { useClub, usePlayer } from '../api/catalog'
import type { Club, Player } from '../api/catalog'
import { useDebounced } from '../hooks/useDebounced'

type Props = {
  value?: number | null
  onChange?: (value: number | null) => void
  disabled?: boolean
  placeholder?: string
  id?: string
  allowClear?: boolean
  style?: React.CSSProperties
}

/**
 * Searchable select over a paginated catalog list (?q=). Shows the first 20 matches;
 * the selected item's name comes from the cached detail query so it shows before any search.
 */
function useEntityOptions<T extends { id: number; name: string }>(
  key: string, path: string, search: string, selected: T | undefined, describe: (row: T) => string,
) {
  const q = useDebounced(search.trim())
  const query = useQuery({
    queryKey: [key, 'list', { q, page: 1, pageSize: 20 }],
    queryFn: ({ signal }) => api.get<T[]>(path, { query: { ...(q ? { q } : {}), page: 1, pageSize: 20 }, signal, notify: false }),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  })
  const options = useMemo(() => {
    const rows = query.data?.data ?? []
    const all = selected && !rows.some(row => row.id === selected.id) ? [selected, ...rows] : rows
    return all.map(row => ({ value: row.id, label: row.name, title: describe(row) }))
  }, [query.data, selected, describe])
  return { options, loading: query.isFetching, error: query.isError }
}

const describeClub = (c: Club) => `${c.name} · ${c.league}`
const describePlayer = (p: Player) => `${p.name} · ${p.position} · ${p.nationality}`

export function ClubSelect({ value, onChange, placeholder = 'Gõ để tìm CLB', ...rest }: Props) {
  const [search, setSearch] = useState('')
  const selected = useClub(value ?? undefined).data
  const { options, loading, error } = useEntityOptions('clubs', '/clubs', search, selected, describeClub)
  return (
    <Select<number>
      {...rest} showSearch={{ filterOption: false, onSearch: setSearch }} value={value ?? null} placeholder={placeholder}
      onChange={next => onChange?.(next ?? null)} options={options} loading={loading}
      notFoundContent={error ? 'Không tải được danh sách CLB' : loading ? 'Đang tìm…' : 'Không có CLB khớp'}
      optionRender={option => option.data.title}
    />
  )
}

export function PlayerSelect({ value, onChange, placeholder = 'Gõ để tìm cầu thủ', ...rest }: Props) {
  const [search, setSearch] = useState('')
  const selected = usePlayer(value ?? undefined).data
  const { options, loading, error } = useEntityOptions('players', '/players', search, selected, describePlayer)
  return (
    <Select<number>
      {...rest} showSearch={{ filterOption: false, onSearch: setSearch }} value={value ?? null} placeholder={placeholder}
      onChange={next => onChange?.(next ?? null)} options={options} loading={loading}
      notFoundContent={error ? 'Không tải được danh sách cầu thủ' : loading ? 'Đang tìm…' : 'Không có cầu thủ khớp'}
      optionRender={option => option.data.title}
    />
  )
}
