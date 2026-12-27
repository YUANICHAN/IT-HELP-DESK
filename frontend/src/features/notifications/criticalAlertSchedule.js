export const CRITICAL_CHIME_INTERVAL = 45000
export const CRITICAL_CHIME_LIMIT = 6

export function needsCriticalAcknowledgement(ticket) {
  return ticket.urgency === 'CRITICAL' && !ticket.acknowledgedAt && !ticket.assignedTo && !ticket.assignee &&
    !['RESOLVED', 'CLOSED', 'CANCELLED', 'REJECTED'].includes(ticket.status)
}

export class CriticalAlertSchedule {
  constructor(userId) {
    this.key = `deskcore:critical-reminders:${userId}`
    this.records = new Map()
    try {
      for (const [id, record] of Object.entries(JSON.parse(sessionStorage.getItem(this.key) || '{}'))) {
        if (Number.isInteger(record.count) && record.count >= 0 && record.count <= CRITICAL_CHIME_LIMIT) {
          this.records.set(id, { count: record.count, nextAt: Number.isFinite(record.nextAt) ? record.nextAt : null, desktopShown: Boolean(record.desktopShown) })
        }
      }
    } catch { /* A fresh in-memory schedule remains available. */ }
  }

  advance(tickets, { now = Date.now(), enabled, ready, play, desktopEnabled, notify }) {
    const active = tickets.filter(needsCriticalAcknowledgement)
    const ids = new Set(active.map(ticket => ticket.id))
    for (const [id, record] of this.records) if (!ids.has(id)) record.nextAt = null
    const due = []
    for (const ticket of active) {
      if (!this.records.has(ticket.id)) this.records.set(ticket.id, { count: 0, nextAt: null, desktopShown: false })
      const record = this.records.get(ticket.id)
      if (desktopEnabled && !record.desktopShown && notify(ticket)) record.desktopShown = true
      if (!enabled || !ready) record.nextAt = null
      else if (record.count < CRITICAL_CHIME_LIMIT) {
        record.nextAt ??= record.count === 0 ? now : now + CRITICAL_CHIME_INTERVAL
        if (record.nextAt <= now) due.push(record)
      }
    }
    // Coalesce simultaneous arrivals into one sound, avoiding overlapping alarms.
    if (due.length && play({ escalated: due.some(record => record.count === CRITICAL_CHIME_LIMIT - 1) }) !== false) {
      for (const record of due) {
        record.count += 1
        record.nextAt = record.count < CRITICAL_CHIME_LIMIT ? now + CRITICAL_CHIME_INTERVAL : null
      }
    }
    const progress = Object.fromEntries(active.map(ticket => {
      const record = this.records.get(ticket.id)
      return [ticket.id, { count: record.count, nextAt: record.nextAt, remainingSeconds: record.nextAt == null ? null : Math.max(0, Math.ceil((record.nextAt - now) / 1000)) }]
    }))
    // Bound persisted history while keeping the active queue intact.
    for (const id of this.records.keys()) {
      if (this.records.size <= Math.max(200, active.length)) break
      if (!ids.has(id)) this.records.delete(id)
    }
    try { sessionStorage.setItem(this.key, JSON.stringify(Object.fromEntries(this.records))) } catch { /* Storage can be disabled. */ }
    return progress
  }
}
