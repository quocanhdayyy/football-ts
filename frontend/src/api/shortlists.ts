import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError } from './client'
import type { ApiResponse } from './types'

// Shortlists: named lists (shortlist-lists) holding player entries (shortlist-items). Owner-scoped:
// a Scout sees their own, an Admin sees all. Adding without shortlistId uses the owner's default list.

export type ShortlistList = { id: number; userId: number; name: string; defaultOwnerId: number | null; createdAt: string; _count: { items: number } }
export type ShortlistItem = {
  id: number
  shortlistId: number
  userId: number
  playerId: number
  requirementId: number | null
  note: string | null
  priority: number
  createdAt: string
}
export type ShortlistItemInput = { playerId: number; requirementId: number; shortlistId?: number; note?: string | null }
export type ShortlistItemPatch = { note?: string | null; priority?: number; requirementId?: number | null }

export const LISTS_KEY = 'shortlist-lists'
export const ITEMS_KEY = 'shortlist-items'

function dataOf<T>(result: ApiResponse<T> | null): T {
  if (result === null) throw new ApiError('Backend trả 204 thay vì dữ liệu.', 204, 'PROTOCOL')
  return result.data
}

/** First 100 lists, enough for pickers; the shortlist page pages through all of them. */
export function useShortlistLists(enabled = true) {
  return useQuery({
    queryKey: [LISTS_KEY, 'list', { page: 1, pageSize: 100 }],
    queryFn: ({ signal }) => api.get<ShortlistList[]>('/shortlist-lists', { query: { page: 1, pageSize: 100 }, signal, notify: false }),
    enabled,
  })
}

function useInvalidateShortlists() {
  const client = useQueryClient()
  return () => {
    void client.invalidateQueries({ queryKey: [LISTS_KEY] })
    void client.invalidateQueries({ queryKey: [ITEMS_KEY] })
  }
}

export function useAddToShortlist() {
  const invalidate = useInvalidateShortlists()
  return useMutation({
    mutationFn: async (input: ShortlistItemInput) => dataOf(await api.post<ShortlistItem>('/shortlist-items', input, { notify: false })),
    onSuccess: invalidate,
  })
}

export function useUpdateShortlistItem() {
  const invalidate = useInvalidateShortlists()
  return useMutation({
    mutationFn: async ({ id, patch }: { id: number; patch: ShortlistItemPatch }) => dataOf(await api.patch<ShortlistItem>(`/shortlist-items/${id}`, patch, { notify: false })),
    onSuccess: invalidate,
  })
}

export function useDeleteShortlistItem() {
  const invalidate = useInvalidateShortlists()
  return useMutation({
    mutationFn: (id: number) => api.noContent(`/shortlist-items/${id}`, { method: 'DELETE' }),
    onSuccess: invalidate,
  })
}

export function useSaveShortlistList() {
  const invalidate = useInvalidateShortlists()
  return useMutation({
    mutationFn: async ({ id, name }: { id?: number; name: string }) => id === undefined
      ? dataOf(await api.post<ShortlistList>('/shortlist-lists', { name }, { notify: false }))
      : dataOf(await api.patch<ShortlistList>(`/shortlist-lists/${id}`, { name }, { notify: false })),
    onSuccess: invalidate,
  })
}

export function useDeleteShortlistList() {
  const invalidate = useInvalidateShortlists()
  return useMutation({
    mutationFn: (id: number) => api.noContent(`/shortlist-lists/${id}`, { method: 'DELETE' }),
    onSuccess: invalidate,
  })
}
