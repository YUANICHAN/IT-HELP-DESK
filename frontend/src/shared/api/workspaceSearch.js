import { fetchTickets } from './ticketsApi.js'
import { fetchAssets } from './assetsApi.js'
import { fetchDirectory } from './operationsApi.js'
import { hasAnyCapability, normalizeRole, ROLES } from '../config/navigation.js'

// Reuse the existing API scopes; never fetch the employee directory for non-admins.
export async function searchWorkspace(text, { user, permissions, basePath, signal } = {}) {
  const search = text.trim().slice(0, 100)
  if (search.length < 2) return []
  const role = normalizeRole(user?.role)
  const operational = basePath === '/technician'
  const query = { search, page: 1, limit: 6 }
  const requests = []

  if (!operational || hasAnyCapability(permissions, ['support', 'ticket_triage', 'department_supervise'])) {
    requests.push(fetchTickets(query, { signal }).then(data => (data.tickets || []).map(ticket => ({
      id: `ticket:${ticket.id}`, code: ticket.reference, title: ticket.title, type: 'Ticket',
      to: `${basePath}/tickets/${encodeURIComponent(ticket.id)}`,
    }))))
  }
  if (!operational || hasAnyCapability(permissions, ['support', 'asset_manage', 'asset_view', 'department_supervise'], user?.departmentId)) {
    requests.push(fetchAssets(query, { signal }).then(data => (data.assets || []).map(asset => ({
      id: `asset:${asset.id}`, code: asset.assetTag,
      title: [asset.manufacturer, asset.model].filter(Boolean).join(' ') || asset.category,
      type: 'Asset', to: `${basePath}/assets/${encodeURIComponent(asset.id)}`,
    }))))
  }
  if (role === ROLES.ADMIN) {
    requests.push(fetchDirectory({ signal }).then(data => (data.employees || [])
      .filter(employee => [employee.displayName, employee.email, employee.employeeNumber, employee.departmentName]
        .some(value => value?.toLowerCase().includes(search.toLowerCase())))
      .slice(0, 6).map(employee => ({
        id: `employee:${employee.id}`, code: employee.employeeNumber || employee.email,
        title: employee.displayName, type: 'Employee',
        to: `/admin/employees/${encodeURIComponent(employee.id)}`,
      }))))
  }
  return (await Promise.all(requests)).flat()
}
