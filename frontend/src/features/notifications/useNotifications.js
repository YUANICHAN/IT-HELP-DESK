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
import { acknowledgeTicket } from '../../shared/api/ticketsApi.js'
import { ticketKeys } from '../../shared/api/queryKeys.js'

const EMPTY_CRITICAL = []

export default function useNotifications({ poll = false } = {}) {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const { showToast } = useToast()
  const query = useQuery({
    queryKey: notificationKeys.list({ page: 1, limit: 50, recipientId: user?.id }),
    queryFn: ({ signal }) => fetchNotifications({ page: 1, limit: 50 }, { signal }),
    enabled: Boolean(user?.id),
    refetchInterval: poll ? 10000 : false,
    refetchIntervalInBackground: poll,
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
  const acknowledgeMutation = useMutation({
    mutationFn: acknowledgeTicket,
    onMutate: async ticketId => {
      await queryClient.cancelQueries({ queryKey: notificationKeys.lists() })
      const removed = queryClient.getQueriesData({ queryKey: notificationKeys.lists() })
        .flatMap(([, data]) => data?.criticalTickets || []).find(ticket => ticket.id === ticketId)
      queryClient.setQueriesData({ queryKey: notificationKeys.lists() }, data => data ? {
        ...data, criticalTickets: (data.criticalTickets || []).filter(ticket => ticket.id !== ticketId),
      } : data)
      return { removed }
    },
    onSuccess: () => showToast('Critical ticket acknowledged. Reminders stopped.'),
    onError: (error, _ticketId, context) => {
      if (context?.removed) queryClient.setQueriesData({ queryKey: notificationKeys.lists() }, data => data ? {
        ...data, criticalTickets: [...(data.criticalTickets || []).filter(ticket => ticket.id !== context.removed.id), context.removed],
      } : data)
      showToast(error?.message || 'Unable to acknowledge ticket.', { tone: 'danger' })
    },
    onSettled: (_data, _error, ticketId) => Promise.all([
      queryClient.invalidateQueries({ queryKey: notificationKeys.lists() }),
      queryClient.invalidateQueries({ queryKey: ticketKeys.detail(ticketId) }),
      queryClient.invalidateQueries({ queryKey: ['admin', 'employees'] }),
    ]),
  })

  return {
    query,
    notifications,
    criticalTickets: query.data?.criticalTickets ?? EMPTY_CRITICAL,
    acknowledge: acknowledgeMutation.mutate,
    acknowledgingId: acknowledgeMutation.isPending ? acknowledgeMutation.variables : null,
    unreadCount: query.data?.unreadTotal ?? notifications.filter((notification) => !notification.read).length,
    markRead: readMutation.mutate,
    deleteRead: deleteMutation.mutate,
    deletingNotificationId: deleteMutation.isPending ? deleteMutation.variables : null,
    markingRead: readMutation.isPending || readAllMutation.isPending,
    markAllRead: readAllMutation.mutate,
  }
}
