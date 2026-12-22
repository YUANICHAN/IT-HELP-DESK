const CONVERSATION_EVENTS = new Set(['PUBLIC_REPLY_ADDED', 'PRIVATE_REPLY_ADDED', 'INTERNAL_NOTE_ADDED'])

export function isTicketHistoryEvent(event) {
  const type = (event.type || event.eventType || '').replace(/^TICKET_/, '')
  return !CONVERSATION_EVENTS.has(type)
}
