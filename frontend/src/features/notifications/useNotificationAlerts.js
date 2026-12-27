import { useEffect, useMemo, useRef, useState } from 'react'
import { useToast } from '../../shared/feedback/useToast.js'
import { CriticalAlertSchedule, CRITICAL_CHIME_LIMIT, needsCriticalAcknowledgement } from './criticalAlertSchedule.js'

export default function useNotificationAlerts({ userId, query, notifications, onOpen, playCritical, stopCritical, soundEnabled, soundReady, criticalTickets, desktop }) {
  const { showToast, dismissToast } = useToast()
  const seen = useRef({ userId: null, ids: new Set() })
  const shown = useRef(new Set())
  const scheduler = useRef(null)
  const [reminders, setReminders] = useState({ userId: null, progress: {} })
  const activeTickets = useMemo(() => criticalTickets.filter(needsCriticalAcknowledgement), [criticalTickets])
  const { enabled: desktopEnabled, notify, closeInactive } = desktop

  useEffect(() => {
    if (!userId) return undefined
    if (scheduler.current?.userId !== userId) scheduler.current = { userId, schedule: new CriticalAlertSchedule(userId) }
    closeInactive(desktopEnabled ? activeTickets.map(ticket => ticket.id) : [])
    let interval = null
    function tick() {
      const progress = scheduler.current.schedule.advance(activeTickets, {
        enabled: soundEnabled, ready: soundReady, play: playCritical,
        desktopEnabled, notify,
      })
      setReminders({ userId, progress })
      if (interval != null && Object.values(progress).every(record => record.count >= CRITICAL_CHIME_LIMIT)) {
        window.clearInterval(interval)
        interval = null
      }
    }
    const initial = window.setTimeout(tick, 0)
    if (activeTickets.length && soundEnabled && soundReady) interval = window.setInterval(tick, 1000)
    return () => {
      window.clearTimeout(initial)
      if (interval != null) window.clearInterval(interval)
      stopCritical()
    }
  }, [userId, activeTickets, soundEnabled, soundReady, playCritical, stopCritical, desktopEnabled, notify, closeInactive])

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
  }, [userId, query.isSuccess, notifications, showToast, onOpen, playCritical])

  return { activeTickets, progress: reminders.userId === userId ? reminders.progress : {} }
}
