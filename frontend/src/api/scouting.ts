import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError } from './client'
import type { ApiResponse } from './types'

// Club requirements and quotes (matching-inputs). Both are owner-scoped by the backend:
// a Scout only sees their own, an Admin sees all. IDs outside scope answer 404.

export type Requirement = {
  id: number
  clubId: number
  userId: number
  minAge: number
  maxAge: number
  salaryLimit: string
  position: string
  priority: number
  budget: string
}
/** Body for POST/PATCH /club-requirements. Money as decimal strings; userId comes from the token. */
export type RequirementInput = Omit<Requirement, 'id' | 'userId'>

export type Quote = {
  id: number
  userId: number
  requirementId: number
  playerId: number
  estimatedFee: string | null
  expectedSalaryPerYear: string | null
  feeSource: string | null
  salarySource: string | null
  createdAt: string
  updatedAt: string
}
/** null = unknown (not 0). An amount and its source are set or cleared together. */
export type QuoteAmounts = Pick<Quote, 'estimatedFee' | 'feeSource' | 'expectedSalaryPerYear' | 'salarySource'>
export type QuoteCreateInput = QuoteAmounts & { playerId: number; requirementId: number }

/** POST/PATCH must answer with JSON data; a 204 here is a backend contract break. */
function dataOf<T>(result: ApiResponse<T> | null): T {
  if (result === null) throw new ApiError('Backend trả 204 thay vì dữ liệu đã lưu.', 204, 'PROTOCOL')
  return result.data
}

export const REQUIREMENTS_KEY = 'club-requirements'
export const QUOTES_KEY = 'matching-inputs'

export function useRequirement(id: number | undefined) {
  return useQuery({
    queryKey: [REQUIREMENTS_KEY, 'detail', id],
    queryFn: async ({ signal }) => (await api.get<Requirement>(`/club-requirements/${id}`, { signal, notify: false })).data,
    enabled: id !== undefined,
  })
}

// Form submits show errors inline (notify:false); deletes rely on the global toast for the backend message.

export function useSaveRequirement() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, input }: { id?: number; input: RequirementInput }) => id === undefined
      ? dataOf(await api.post<Requirement>('/club-requirements', input, { notify: false }))
      : dataOf(await api.patch<Requirement>(`/club-requirements/${id}`, input, { notify: false })),
    onSuccess: saved => {
      client.setQueryData([REQUIREMENTS_KEY, 'detail', saved.id], saved)
      void client.invalidateQueries({ queryKey: [REQUIREMENTS_KEY, 'list'] })
    },
  })
}

export function useDeleteRequirement() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.noContent(`/club-requirements/${id}`, { method: 'DELETE' }),
    onSuccess: (_, id) => {
      client.removeQueries({ queryKey: [REQUIREMENTS_KEY, 'detail', id] })
      void client.invalidateQueries({ queryKey: [REQUIREMENTS_KEY, 'list'] })
    },
  })
}

export function useSaveQuote() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (args: { id: number; input: QuoteAmounts } | { id?: undefined; input: QuoteCreateInput }) => args.id === undefined
      ? dataOf(await api.post<Quote>('/matching-inputs', args.input, { notify: false }))
      : dataOf(await api.patch<Quote>(`/matching-inputs/${args.id}`, args.input, { notify: false })),
    onSuccess: () => { void client.invalidateQueries({ queryKey: [QUOTES_KEY] }) },
  })
}

export function useDeleteQuote() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.noContent(`/matching-inputs/${id}`, { method: 'DELETE' }),
    onSuccess: () => { void client.invalidateQueries({ queryKey: [QUOTES_KEY] }) },
  })
}
