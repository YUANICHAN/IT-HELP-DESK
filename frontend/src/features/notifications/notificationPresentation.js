import { normalizeRole, ROLES } from '../../shared/config/navigation.js'

export function notificationTarget(notification, role) {
  const resource = notification.resource
  const basePath = normalizeRole(role) === ROLES.EMPLOYEE ? '/employee' : '/technician'
  if (resource) {
    if (!resource.link || !resource.id) return null
    if (resource.type === 'TICKET') return `${basePath}/tickets/${encodeURIComponent(resource.id)}`
    if (resource.type === 'ASSET') return `${basePath}/assets/${encodeURIComponent(resource.id)}`
    return null
  }
  if (notification.ticketId) return `${basePath}/tickets/${encodeURIComponent(notification.ticketId)}`
  if (notification.assetId) return `${basePath}/assets/${encodeURIComponent(notification.assetId)}`
  return null
}

export function presentNotification(notification, role) {
  const priority = notification.priority || notification.metadata?.priority
  const reference = notification.metadata?.reference || notification.metadata?.assetTag
  const createdAt = notification.deliveredAt || notification.createdAt
  const date = new Date(createdAt)
  return {
    ...notification,
    priority,
    critical: priority === 'P1',
    type: notification.eventType || notification.type,
    read: Boolean(notification.readAt || notification.read),
    createdAt,
    time: Number.isNaN(date.getTime()) ? '' : date.toLocaleString(),
    title: notification.title || (notification.eventType || notification.type || 'Notification').replaceAll('_', ' '),
    body: notification.body || notification.message || [reference, priority === 'P1' ? 'Critical priority' : null].filter(Boolean).join(' · '),
    to: notificationTarget(notification, role),
  }
}
