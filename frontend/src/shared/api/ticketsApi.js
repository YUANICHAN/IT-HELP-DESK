import { httpClient } from './httpClient.js'
import { createIdempotencyManager, serializeJsonBody } from './idempotency.js'

const idempotency = createIdempotencyManager()

const ACTION_PATHS = {
  comment: 'comments',
  worklog: 'worklogs',
}

async function runIdempotentJson({ scope, path, method = 'POST', body }) {
  const serializedBody = serializeJsonBody(body)
  const { key } = idempotency.begin(scope, serializedBody)
  try {
    const result = await httpClient.request(path, {
      method,
      serializedBody,
      idempotencyKey: key,
    })
    idempotency.finish(scope, 'definitive')
    return result
  } catch (error) {
    idempotency.finish(scope, error?.status ? 'definitive' : 'uncertain')
    throw error
  }
}

export async function fetchTickets(query = {}, { signal } = {}) {
  return httpClient.get('/tickets', { query, signal })
}

export async function acknowledgeTicket(ticketId) {
  return httpClient.patch(`/tickets/${encodeURIComponent(ticketId)}/acknowledge`, { body: {} })
}

export async function fetchQueue(query = {}, { signal } = {}) {
  return httpClient.get('/queue', { query, signal })
}

export async function fetchTicketDetail(ticketId, { signal } = {}) {
  const data = await httpClient.get(`/tickets/${encodeURIComponent(ticketId)}`, { signal })
  return data.ticket
}

export async function fetchTicketComments(ticketId, query = {}, { signal } = {}) {
  return httpClient.get(`/tickets/${encodeURIComponent(ticketId)}/comments`, {
    query,
    signal,
  })
}

export async function fetchTicketEvents(ticketId, query = {}, { signal } = {}) {
  return httpClient.get(`/tickets/${encodeURIComponent(ticketId)}/events`, {
    query,
    signal,
  })
}

export async function createTicket(payload) {
  const result = await runIdempotentJson({
    scope: 'tickets:create',
    path: '/tickets',
    method: 'POST',
    body: payload,
  })
  return result.ticket
}

export async function runTicketCommand(ticketId, action, payload) {
  const encodedId = encodeURIComponent(ticketId)
  const isPatch = action === 'patch'
  const segment = ACTION_PATHS[action] ?? action
  return runIdempotentJson({
    scope: `tickets:${ticketId}:${action}`,
    path: isPatch ? `/tickets/${encodedId}` : `/tickets/${encodedId}/${segment}`,
    method: isPatch ? 'PATCH' : 'POST',
    body: payload,
  })
}

export async function startRemoteSupportSession(ticketId, assetId) {
  return httpClient.post(`/tickets/${encodeURIComponent(ticketId)}/remote-session`, {
    body: { ...(assetId ? { assetId } : {}) },
  })
}
