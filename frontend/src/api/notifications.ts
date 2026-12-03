import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError } from './client'
import type { ApiResponse } from './types'

// Notifications are owner-scoped: a Scout sees their own; an Admin sees every account's
// (the API has no "only mine" filter for Admin). Only Admin can create them.

export type NotificationType =
  | 'CONTRACT_RENEWED' | 'CONTRACT_TERMINATED' | 'CONTRACT_EXPIRING'
  | 'MARKET_VALUE_CHANGED' | 'RELEASE_CLAUSE_CHANGED' | 'INJURY_RECORDED'
export type Notification = {
  id: number
  userId: number
  playerId: number | null
  type: NotificationType
  title: string
  content: string
  eventKey: string
  createdAt: string
  readAt: string | null
}
export type NotificationInput = Pick<Notification, 'userId' | 'type' | 'title' | 'content' | 'eventKey'> & { playerId?: number | null }

export const NOTIFICATION_TYPE: Record<NotificationType, { label: string; color: string }> = {
  CONTRACT_RENEWED: { label: 'Gia hạn hợp đồng', color: 'green' },
  CONTRACT_TERMINATED: { label: 'Chấm dứt hợp đồng', color: 'red' },
  CONTRACT_EXPIRING: { label: 'Hợp đồng sắp hết', color: 'orange' },
  MARKET_VALUE_CHANGED: { label: 'Giá trị thay đổi', color: 'blue' },
  RELEASE_CLAUSE_CHANGED: { label: 'Phí giải phóng thay đổi', color: 'purple' },
  INJURY_RECORDED: { label: 'Chấn thương mới', color: 'volcano' },
}

export const NOTIFICATIONS_KEY = 'notifications'

/** Unread count for the header badge: one tiny request (pageSize 1), refreshed every minute. */
export function useUnreadCount() {
  return useQuery({
    queryKey: [NOTIFICATIONS_KEY, 'unread-count'],
    queryFn: async ({ signal }) => (await api.get<Notification[]>('/notifications', { query: { unread: 'true', page: 1, pageSize: 1 }, signal, notify: false })).meta?.total ?? 0,
    refetchInterval: 60_000,
    staleTime: 30_000,
  })
}

function dataOf<T>(result: ApiResponse<T> | null): T {
  if (result === null) throw new ApiError('Backend trả 204 thay vì dữ liệu.', 204, 'PROTOCOL')
  return result.data
}

function useInvalidate() {
  const client = useQueryClient()
  return () => { void client.invalidateQueries({ queryKey: [NOTIFICATIONS_KEY] }) }
}

export function useMarkNotification() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({ id, isRead }: { id: number; isRead: boolean }) =>
      dataOf(await api.patch<Notification>(`/notifications/${id}`, { isRead })),
    onSuccess: invalidate,
  })
}

/** No bulk endpoint: marks the given IDs one by one, then refreshes once. */
export function useMarkManyRead() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (ids: number[]) => {
      for (const id of ids) await api.patch<Notification>(`/notifications/${id}`, { isRead: true })
    },
    onSettled: invalidate,
  })
}

export function useDeleteNotification() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (id: number) => api.noContent(`/notifications/${id}`, { method: 'DELETE' }),
    onSuccess: invalidate,
  })
}

export function useCreateNotification() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (input: NotificationInput) => dataOf(await api.post<Notification>('/notifications', input, { notify: false })),
    onSuccess: invalidate,
  })
}
