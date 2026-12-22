import { useEffect, useRef } from 'react'
import { useToast } from '../../shared/feedback/useToast.js'

export default function useNotificationAlerts({ userId, query, notifications, onOpen, playCritical }) {
  const { showToast, dismissToast } = useToast()
  const seen = useRef({ userId: null, ids: new Set() })
  const shown = useRef(new Set())

  useEffect(() => {
    const toastIds = shown.current
    return () => {
      for (const id of toastIds) dismissToast(id)
      toastIds.clear()
    }
  }, [userId, dismissToast])

  useEffect(() => {
    if (!query.isSuccess) return
    if (seen.current.userId !== userId) {
      seen.current = { userId, ids: new Set(notifications.map((notification) => notification.id)) }
      return
    }
    const fresh = notifications.filter((notification) => !seen.current.ids.has(notification.id) && !notification.read)
    for (const notification of notifications) seen.current.ids.add(notification.id)
    const alerts = fresh.slice(0, 3).reverse()
    for (const notification of alerts) {
      const id = showToast(notification.title, {
        tone: notification.critical ? 'critical' : 'info',
        description: notification.body,
        duration: notification.critical ? 12000 : 7000,
        actionLabel: notification.to ? (notification.resource?.type === 'ASSET' ? 'Open asset' : 'Open ticket') : undefined,
        onAction: notification.to ? () => onOpen(notification) : undefined,
      })
      shown.current.add(id)
    }
    if (alerts.some((notification) => notification.critical)) playCritical()
  }, [userId, query.isSuccess, notifications, showToast, onOpen, playCritical])
}
