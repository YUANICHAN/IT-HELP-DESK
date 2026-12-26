import { screen, waitFor, within } from '@testing-library/react'
import { delay, http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { AppRoutes } from '../app/router.jsx'
import { authFixture } from '../test/fixtures/auth.js'
import { renderWithProviders } from '../test/renderWithProviders.jsx'
import { server } from '../test/server.js'

const employee = {
  id: 'employee-1', displayName: 'Alex Rivera', email: 'alex@example.test',
  role: 'TECHNICIAN', status: 'ACTIVE', departmentId: 'dept-ops', departmentName: 'Operations',
  grants: [], assignedAssetsCount: 1, openTicketsCount: 2, createdAt: '2026-10-01T08:00:00Z', lastLoginAt: null,
}
const pageInfo = { page: 1, pageSize: 20, totalItems: 1, totalPages: 1 }

function renderProfile({ route = '/admin/employees/employee-1', profile = employee, role = 'ADMINISTRATOR' } = {}) {
  const state = { employee: { ...profile } }
  server.use(
    http.get('*/api/v1/auth/me', () => HttpResponse.json({ data: authFixture({ user: { role } }) })),
    http.get('*/api/v1/admin/users/employee-1', () => HttpResponse.json({ data: { employee: state.employee, departments: [{ id: 'dept-ops', name: 'Operations' }] } })),
    http.get('*/api/v1/admin/users/employee-1/tickets', () => HttpResponse.json({ data: { tickets: [{
      id: 'ticket-1', reference: 'TCK-0001', title: 'Office computer cannot start', status: 'OPEN', priority: 'P2', requester: { id: 'peer' }, assignee: { id: employee.id }, submittedAt: '2026-10-10T08:00:00Z',
    }], pagination: pageInfo } })),
    http.get('*/api/v1/admin/users/employee-1/assets', () => HttpResponse.json({ data: { assets: [{
      id: 'asset-1', assetTag: 'AST-0001', manufacturer: 'Lenovo', model: 'ThinkPad', category: 'LAPTOP', status: 'ASSIGNED', assignedAt: '2026-10-10T08:00:00Z',
    }], pagination: pageInfo } })),
    http.get('*/api/v1/admin/users/employee-1/activity', () => HttpResponse.json({ data: { events: [{
      id: 'event-1', eventType: 'PASSWORD_RESET', outcome: 'SUCCESS', occurredAt: '2026-10-12T08:00:00Z', actor: { displayName: 'Administrator' },
    }], pagination: pageInfo } })),
  )
  return { ...renderWithProviders(<AppRoutes />, { route }), state }
}

describe('employee detail', () => {
  it('loads employee-specific tabs and opens working administrative ticket and asset records', async () => {
    const { user } = renderProfile()
    await screen.findByRole('heading', { name: 'Alex Rivera' })
    await user.click(screen.getByRole('tab', { name: 'Tickets' }))
    const ticketLink = await screen.findByRole('link', { name: 'TCK-0001' })
    expect(ticketLink).toHaveAttribute('href', '/admin/tickets/ticket-1')
    expect(screen.getByText('Assigned', { exact: true })).toBeInTheDocument()
    server.use(http.get('*/api/v1/admin/records/tickets/ticket-1', () => HttpResponse.json({ data: { record: {
      id: 'ticket-1', reference: 'TCK-0001', title: 'Office computer cannot start', status: 'OPEN', priority: 'P2', departmentName: 'Operations',
    } } })))
    await user.click(ticketLink)
    expect(await screen.findByRole('heading', { name: 'TCK-0001' })).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Back to Employee', exact: true }))
    await screen.findByRole('heading', { name: 'Alex Rivera' })
    await user.click(screen.getByRole('tab', { name: 'Assigned Assets' }))
    const assetLink = await screen.findByRole('link', { name: 'AST-0001' })
    expect(assetLink).toHaveAttribute('href', '/admin/assets/asset-1')
    expect(screen.getByText('Lenovo ThinkPad')).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Activity Log' }))
    expect(await screen.findByText('Password reset')).toBeInTheDocument()
  })

  it('reuses the edit and permissions dialogs and refreshes profile data after changes', async () => {
    const { user, state } = renderProfile()
    server.use(
      http.patch('*/api/v1/admin/users/employee-1', async ({ request }) => {
        state.employee = { ...state.employee, ...await request.json() }
        return HttpResponse.json({ data: { user: state.employee, sessionsRevoked: false } })
      }),
      http.post('*/api/v1/admin/access-grants', async ({ request }) => {
        const payload = await request.json()
        expect(payload.userId).toBe(employee.id)
        state.employee.grants = [{ id: 'grant-1', capability: payload.capability, scope: { type: 'DEPARTMENT', department: { id: 'dept-ops', name: 'Operations' } } }]
        return HttpResponse.json({ data: { accessGrant: state.employee.grants[0] } }, { status: 201 })
      }),
      http.post('*/api/v1/admin/access-grants/grant-1/revoke', () => {
        state.employee.grants = []
        return HttpResponse.json({ data: { accessGrant: { id: 'grant-1', revokedAt: '2026-10-12T10:00:00Z' } } })
      }),
    )
    await user.click(await screen.findByRole('button', { name: 'Edit', exact: true }))
    const name = screen.getByLabelText(/^Full name/)
    await user.clear(name)
    await user.type(name, 'Alex Santos')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByRole('heading', { name: 'Alex Santos' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Manage Permissions (0)' }))
    const dialog = screen.getByRole('dialog', { name: 'Manage permissions' })
    await user.click(within(dialog).getByRole('button', { name: 'Grant capability' }))
    expect(await within(dialog).findByRole('button', { name: 'Revoke support' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Manage Permissions (1)' })).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Revoke support' }))
    await waitFor(() => expect(within(dialog).queryByRole('button', { name: 'Revoke support' })).not.toBeInTheDocument())
    expect(screen.getByRole('button', { name: 'Manage Permissions (0)' })).toBeInTheDocument()
  })

  it('shows tab skeletons, empty states, retryable errors, and paginated results', async () => {
    const { user } = renderProfile({ route: '/admin/employees/employee-1?tab=assets' })
    let fail = true
    server.use(http.get('*/api/v1/admin/users/employee-1/assets', async () => {
      await delay(80)
      if (fail) return HttpResponse.json({ error: { code: 'UNAVAILABLE', message: 'Assets are temporarily unavailable.' } }, { status: 503 })
      return HttpResponse.json({ data: { assets: [], pagination: { ...pageInfo, totalItems: 0 } } })
    }))
    expect(await screen.findByRole('status', { name: 'Loading assigned assets' })).toBeInTheDocument()
    expect(await screen.findByText('The service is temporarily unavailable.')).toBeInTheDocument()
    fail = false
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('No assigned assets')).toBeInTheDocument()
    server.use(http.get('*/api/v1/admin/users/employee-1/tickets', ({ request }) => {
      const page = Number(new URL(request.url).searchParams.get('page'))
      return HttpResponse.json({ data: { tickets: [{ id: `ticket-${page}`, reference: `TCK-${page}`, title: 'Synthetic ticket', status: 'OPEN', requester: { id: employee.id } }], pagination: { page, pageSize: 20, totalItems: 21, totalPages: 2 } } })
    }))
    await user.click(screen.getByRole('tab', { name: 'Tickets' }))
    await screen.findByRole('link', { name: 'TCK-1' })
    await user.click(screen.getByRole('button', { name: 'Go to next page' }))
    expect(await screen.findByRole('link', { name: 'TCK-2' })).toBeInTheDocument()
  })

  it('handles missing employees', async () => {
    renderProfile()
    server.use(http.get('*/api/v1/admin/users/employee-1', () => HttpResponse.json({ error: { code: 'USER_NOT_FOUND', message: 'Employee was not found.' } }, { status: 404 })))
    expect(await screen.findByText('Employee not found')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to Employees' })).toBeInTheDocument()
  })

  it('redirects non-administrators before requesting an employee profile', async () => {
    let profileRequested = false
    renderProfile({ role: 'EMPLOYEE' })
    server.use(
      http.get('*/api/v1/admin/users/employee-1', () => { profileRequested = true; return HttpResponse.json({ data: {} }) }),
      http.get('*/api/v1/dashboard', () => HttpResponse.json({ data: { dashboard: { sections: { personal: {} } } } })),
    )
    expect(await screen.findByText(/welcome back, synthetic requester/i)).toBeInTheDocument()
    expect(profileRequested).toBe(false)
  })
})
