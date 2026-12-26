import { httpClient } from './httpClient.js'
import { createIdempotencyManager, serializeJsonBody } from './idempotency.js'

const idempotency = createIdempotencyManager()

/* Approvals */
export async function fetchApprovals(query = {}, { signal } = {}) {
  return httpClient.get('/approvals', { query, signal })
}

export async function decideApproval(approvalId, payload) {
  const scope = `approvals:${approvalId}:decision`
  const serializedBody = serializeJsonBody(payload)
  const { key } = idempotency.begin(scope, serializedBody)
  try {
    const res = await httpClient.post(
      `/approvals/${encodeURIComponent(approvalId)}/decision`,
      { serializedBody, idempotencyKey: key },
    )
    idempotency.finish(scope, 'definitive')
    return res
  } catch (error) {
    idempotency.finish(scope, error?.status ? 'definitive' : 'uncertain')
    throw error
  }
}

/* Notifications */
export async function fetchNotifications(query = {}, { signal } = {}) {
  return httpClient.get('/notifications', { query, signal })
}

export async function markNotificationRead(id) {
  return httpClient.post(`/notifications/${encodeURIComponent(id)}/read`)
}

export async function markAllNotificationsRead() {
  return httpClient.post('/notifications/read-all')
}

export async function deleteReadNotification(id) {
  return httpClient.delete(`/notifications/${encodeURIComponent(id)}`)
}

/* Admin Access Grants */
export async function fetchAccessGrants({ signal } = {}) {
  return httpClient.get('/admin/access-grants', { signal })
}

export async function createAccessGrant(payload) {
  return httpClient.post('/admin/access-grants', { body: payload })
}

export async function revokeAccessGrant(grantId) {
  return httpClient.post(`/admin/access-grants/${encodeURIComponent(grantId)}/revoke`)
}

/* Reporting */
export async function fetchReports(query = {}, { signal } = {}) {
  const data = await httpClient.get('/reports', { query, signal })
  return data.report
}

export async function fetchDirectory({ signal } = {}) {
  return httpClient.get('/admin/access-grants/directory', { signal })
}

export async function fetchEmployee(userId, { signal } = {}) {
  return httpClient.get(`/admin/users/${encodeURIComponent(userId)}`, { signal })
}

export async function fetchEmployeeTab(userId, tab, query = {}, { signal } = {}) {
  const endpoints = { tickets: 'tickets', assets: 'assets', activity: 'activity' }
  if (!Object.hasOwn(endpoints, tab)) throw new TypeError('Unsupported employee tab.')
  return httpClient.get(`/admin/users/${encodeURIComponent(userId)}/${endpoints[tab]}`, { query, signal })
}

export async function fetchEmployeeRecord(kind, recordId, { signal } = {}) {
  return httpClient.get(`/admin/records/${encodeURIComponent(kind)}/${encodeURIComponent(recordId)}`, { signal })
}

export async function updateEmployee(userId, payload) {
  return httpClient.patch(`/admin/users/${encodeURIComponent(userId)}`, { body: payload })
}

export async function resetEmployeePassword(userId, payload) {
  return httpClient.post(`/admin/users/${encodeURIComponent(userId)}/reset-password`, { body: payload })
}

/* Administrator Governance */
export async function fetchAdminOverview({ signal } = {}) {
  const data = await httpClient.get('/admin/overview', { signal })
  return data.overview
}

export async function fetchAdminAuditLogs(query = {}, { signal } = {}) {
  const data = await httpClient.get('/admin/audit-logs', { query, signal })
  return data.audit
}
