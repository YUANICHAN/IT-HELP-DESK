import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/useAuth.js'
import {
  deleteReadNotification,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../shared/api/operationsApi.js'
import { useToast } from '../../shared/feedback/useToast.js'
import { notificationKeys } from '../../shared/api/queryKeys.js'
import { presentNotification } from './notificationPresentation.js'

export default function useNotifications({ poll = false } = {}) {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const { showToast } = useToast()
  const query = useQuery({
    queryKey: notificationKeys.list({ page: 1, limit: 50, recipientId: user?.id }),
    queryFn: ({ signal }) => fetchNotifications({ page: 1, limit: 50 }, { signal }),
    enabled: Boolean(user?.id),
    refetchInterval: poll ? 10000 : false,
  })
  const readMutation = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notificationKeys.lists() }),
    onError: () => showToast('Unable to mark notification as read.', { tone: 'danger' }),
  })
  const readAllMutation = useMutation({
    mutationFn: () => markAllNotificationsRead(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notificationKeys.lists() }),
    onError: () => showToast('Unable to mark notifications as read.', { tone: 'danger' }),
  })
  const deleteMutation = useMutation({
    mutationFn: deleteReadNotification,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notificationKeys.lists() }),
    onError: (error) => showToast(error?.message || 'Unable to delete notification.', { tone: 'danger' }),
  })
  const notifications = (query.data?.notifications ?? []).map((notification) => presentNotification(notification, user?.role))

  return {
    query,
    notifications,
    unreadCount: query.data?.unreadTotal ?? notifications.filter((notification) => !notification.read).length,
    markRead: readMutation.mutate,
    deleteRead: deleteMutation.mutate,
    deletingNotificationId: deleteMutation.isPending ? deleteMutation.variables : null,
    markingRead: readMutation.isPending || readAllMutation.isPending,
    markAllRead: readAllMutation.mutate,
  }
}
