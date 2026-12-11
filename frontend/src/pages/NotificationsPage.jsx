import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Bell, CheckCheck } from 'lucide-react'
import { useAuth } from '../features/auth/useAuth.js'
import {
  fetchNotifications,
  markNotificationRead,
} from '../shared/api/operationsApi.js'
import { notificationKeys } from '../shared/api/queryKeys.js'
import { getRoleBasePath, normalizeRole } from '../shared/config/navigation.js'

export default function NotificationsPage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const basePath = getRoleBasePath(normalizeRole(user?.role))

  const [filter, setFilter] = useState('all')

  const { data, isLoading, error } = useQuery({
    queryKey: notificationKeys.list({ page: 1, limit: 50 }),
    queryFn: ({ signal }) =>
      fetchNotifications({ page: 1, limit: 50 }, { signal }),
  })

  const notifications = data?.notifications ?? []
  const unreadCount = notifications.filter((n) => !n.readAt && !n.read).length
  const visibleNotifications =
    filter === 'unread'
      ? notifications.filter((n) => !n.readAt && !n.read)
      : notifications

  const readMutation = useMutation({
    mutationFn: (id) => markNotificationRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.lists() })
    },
  })

  async function markAllRead() {
    const unread = notifications.filter((n) => !n.readAt && !n.read)
    await Promise.allSettled(unread.map((n) => markNotificationRead(n.id)))
    queryClient.invalidateQueries({ queryKey: notificationKeys.lists() })
  }

  return (
    <div className="max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h1 className="text-lg font-semibold text-[#172033] tracking-tight">
            Notifications &amp; Alerts
          </h1>
          <p className="text-xs text-[#667085] mt-0.5">
            Real-time ticket updates, SLA escalations, and asset custody notifications ({unreadCount} unread).
          </p>
        </div>

        {unreadCount > 0 ? (
          <button
            type="button"
            disabled={readMutation.isPending}
            onClick={markAllRead}
            className="px-3 py-1.5 text-xs font-medium bg-white border border-[#E7EAF0] rounded-[6px] text-[#172033] hover:bg-slate-50 inline-flex items-center gap-1.5 self-start sm:self-auto"
          >
            <CheckCheck className="w-3.5 h-3.5 text-[#2563EB]" />
            Mark all as read
          </button>
        ) : null}
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 mb-4">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`px-3 py-1.5 rounded-[6px] text-xs font-medium border transition-colors ${
            filter === 'all'
              ? 'bg-[#2563EB] text-white border-[#2563EB]'
              : 'bg-white text-[#667085] border-[#E7EAF0] hover:text-[#172033]'
          }`}
        >
          All ({notifications.length})
        </button>
        <button
          type="button"
          onClick={() => setFilter('unread')}
          className={`px-3 py-1.5 rounded-[6px] text-xs font-medium border transition-colors ${
            filter === 'unread'
              ? 'bg-[#2563EB] text-white border-[#2563EB]'
              : 'bg-white text-[#667085] border-[#E7EAF0] hover:text-[#172033]'
          }`}
        >
          Unread ({unreadCount})
        </button>
      </div>

      {error ? (
        <div className="mb-4 p-3 rounded-[6px] bg-red-50 border border-red-200 text-xs text-red-700">
          {error.message || 'Unable to load notifications.'}
        </div>
      ) : null}

      {/* Notifications List */}
      <div className="bg-white border border-[#E7EAF0] rounded-[7px] divide-y divide-[#E7EAF0] overflow-hidden">
        {isLoading ? (
          <div className="p-10 text-center text-xs text-[#667085]">
            Loading notifications…
          </div>
        ) : visibleNotifications.length === 0 ? (
          <div className="p-10 text-center">
            <Bell className="w-7 h-7 text-[#98A2B3] mx-auto mb-2" />
            <div className="text-sm font-medium text-[#172033]">You&rsquo;re all caught up</div>
            <p className="text-xs text-[#667085] mt-1">
              No unread alerts in your queue.
            </p>
          </div>
        ) : (
          visibleNotifications.map((item) => {
            const isRead = Boolean(item.readAt || item.read)
            const recordLink = item.ticketId
              ? `${basePath}/tickets/${item.ticketId}`
              : item.assetId
                ? `${basePath}/assets/${item.assetId}`
                : null

            return (
              <div
                key={item.id}
                className={`p-4 flex items-start justify-between gap-4 transition-colors ${
                  isRead ? 'bg-white' : 'bg-blue-50/35'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span
                    className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                      isRead ? 'bg-slate-300' : 'bg-[#2563EB]'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-[#172033]">
                        {item.title || item.type?.replace(/_/g, ' ') || 'Notification'}
                      </span>
                      {item.type ? (
                        <span className="px-1.5 py-0.2 rounded text-[10px] font-medium bg-slate-100 text-[#667085] border border-[#E7EAF0]">
                          {item.type}
                        </span>
                      ) : null}
                    </div>
                    {item.message || item.body ? (
                      <p className="text-xs text-[#667085] mt-1 leading-relaxed">
                        {item.message || item.body}
                      </p>
                    ) : null}
                    <div className="mt-2 flex items-center gap-3 text-[11px]">
                      <span className="text-[#98A2B3] tabular-nums">
                        {item.createdAt
                          ? new Date(item.createdAt).toLocaleString()
                          : ''}
                      </span>
                      {recordLink ? (
                        <Link
                          to={recordLink}
                          onClick={() => {
                            if (!isRead) readMutation.mutate(item.id)
                          }}
                          className="font-medium text-[#2563EB] no-underline hover:underline inline-flex items-center gap-0.5"
                        >
                          Open record <ArrowUpRight className="w-3 h-3" />
                        </Link>
                      ) : null}
                    </div>
                  </div>
                </div>

                {!isRead ? (
                  <button
                    type="button"
                    disabled={readMutation.isPending}
                    onClick={() => readMutation.mutate(item.id)}
                    className="text-[11px] font-medium text-[#667085] hover:text-[#172033] shrink-0"
                  >
                    Mark read
                  </button>
                ) : null}
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}