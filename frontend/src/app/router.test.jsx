import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { AppRoutes } from './router.jsx'
import { createAppQueryClient } from './queryClient.js'
import { renderWithProviders } from '../test/renderWithProviders.jsx'
import { authFixture, sessionsFixture } from '../test/fixtures/auth.js'
import { server } from '../test/server.js'
import { getCsrfToken } from '../shared/api/authIntegration.js'
import { ticketKeys } from '../shared/api/queryKeys.js'

const { swalFire } = vi.hoisted(() => ({ swalFire: vi.fn() }))

vi.mock('sweetalert2', () => ({
  default: { fire: swalFire },
}))

describe('application routes', () => {
  it('requires logout confirmation, then signs out and shows the toast', async () => {
    let logoutRequestMade = false
    const confirmations = [false, true]
    swalFire.mockImplementation((options) => Promise.resolve(
      options.toast ? {} : { isConfirmed: confirmations.shift() },
    ))
    server.use(
      http.get('*/api/v1/auth/me', () =>
        HttpResponse.json({ data: authFixture() }),
      ),
      http.post('*/api/v1/auth/logout', () => {
        logoutRequestMade = true
        return HttpResponse.json({ data: { loggedOut: true } })
      }),
    )
    renderWithProviders(<AppRoutes />, { route: '/employee/overview' })

    const accountButton = await screen.findByRole('button', { name: /synthetic requester/i })
    fireEvent.click(accountButton)
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    await waitFor(() => expect(swalFire).toHaveBeenCalledTimes(1))
    expect(logoutRequestMade).toBe(false)

    fireEvent.click(screen.getByRole('button', { name: /synthetic requester/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(await screen.findByRole('heading', { name: 'Sign in to Lawflow' })).toBeInTheDocument()
    expect(logoutRequestMade).toBe(true)
    expect(swalFire).toHaveBeenCalledWith(expect.objectContaining({
      toast: true,
      title: 'Signed out',
    }))
  })

  it('shows technician system roles correctly in the administrator directory', async () => {
    server.use(
      http.get('*/api/v1/auth/me', () =>
        HttpResponse.json({
          data: authFixture({ user: { role: 'ADMINISTRATOR' } }),
        }),
      ),
      http.get('*/api/v1/admin/access-grants/directory', () =>
        HttpResponse.json({
          data: {
            employees: [
              {
                id: 'technician-1',
                displayName: 'IT Support Technician',
                email: 'technician@example.test',
                departmentName: 'Information Technology',
                role: 'TECHNICIAN',
                status: 'ACTIVE',
                assignedAssetsCount: 0,
                openTicketsCount: 0,
                grants: [],
              },
              {
                id: 'employee-1',
                displayName: 'Standard Employee',
                email: 'employee@example.test',
                departmentName: 'Operations',
                role: 'EMPLOYEE',
                status: 'ACTIVE',
                assignedAssetsCount: 0,
                openTicketsCount: 0,
                grants: [],
              },
            ],
            departments: [],
          },
        }),
      ),
    )
    renderWithProviders(<AppRoutes />, { route: '/admin/employees' })

    const technicianRow = await screen.findByRole('row', { name: /IT Support Technician/ })
    const employeeRow = screen.getByRole('row', { name: /Standard Employee/ })
    expect(within(technicianRow).getByText('Technician')).toBeInTheDocument()
    expect(within(employeeRow).getByText('Employee')).toBeInTheDocument()
  })

  it('renders governance telemetry and the administrator audit history', async () => {
    server.use(
      http.get('*/api/v1/auth/me', () =>
        HttpResponse.json({
          data: authFixture({ user: { role: 'ADMINISTRATOR' } }),
        }),
      ),
      http.get('*/api/v1/admin/overview', () =>
        HttpResponse.json({
          data: {
            overview: {
              summary: {
                accounts: { ACTIVE: 1, INVITED: 0, DISABLED: 0 },
                roleCounts: { EMPLOYEE: 1, TECHNICIAN: 0, ADMINISTRATOR: 1 },
                activeRoleCounts: { EMPLOYEE: 1, TECHNICIAN: 0, ADMINISTRATOR: 1 },
                health: { status: 'ok' },
              },
              departmentReadiness: [{
                id: 'department-1',
                code: 'OPS',
                name: 'Operations',
                activeUserCount: 1,
                activeSupportTechnicianCount: 0,
                hasApprover: false,
                hasTicketTriage: false,
                hasDepartmentSupervisor: false,
                activeLocationCount: 1,
              }],
              telemetry: {
                outbox: { pending: 2, failed: 1, deliveredLast24Hours: 3 },
                activeSessions: 1,
                roleCounts: { EMPLOYEE: 1, TECHNICIAN: 0, ADMINISTRATOR: 1 },
                activeRoleCounts: { EMPLOYEE: 1, TECHNICIAN: 0, ADMINISTRATOR: 1 },
                mustChangePasswordCount: 0,
              },
            },
          },
        }),
      ),
      http.get('*/api/v1/admin/audit-logs', () =>
        HttpResponse.json({
          data: {
            audit: {
              events: [{
                id: 'audit-1',
                occurredAt: '2026-12-11T12:00:00.000Z',
                category: 'AUTH',
                eventType: 'LOGIN',
                outcome: 'SUCCESS',
                actor: {
                  id: 'admin-1',
                  displayName: 'Synthetic Administrator',
                  department: { id: 'department-1', name: 'Operations' },
                },
                targetUser: null,
                targetDepartment: null,
                ipAddress: '192.0.2.1',
              }],
              pagination: { page: 1, limit: 25, total: 1, pages: 1 },
            },
          },
        }),
      ),
    )
    renderWithProviders(<AppRoutes />, { route: '/admin/overview' })

    expect(await screen.findByRole('heading', {
      name: 'System Governance & Health Overview',
    })).toBeInTheDocument()
    expect(screen.getByText('Department Readiness & Approver Coverage')).toBeInTheDocument()
    expect(screen.getByText('Outbox Queue, Active Sessions & Role Distribution')).toBeInTheDocument()
    expect(await screen.findByText('Synthetic Administrator')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: 'View Full Audit History' }))
    expect(await screen.findByRole('heading', { name: 'Audit & Activity Logs' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Filter audit category' })).toBeInTheDocument()
    expect(await screen.findByText('192.0.2.1')).toBeInTheDocument()
  })

  it.each([
    '/admin/tickets',
    '/admin/my-tickets',
    '/admin/submit-request',
    '/admin/assets',
    '/admin/assigned-assets',
    '/admin/asset-transfers',
    '/admin/maintenance',
    '/admin/reports',
    '/technician/tickets',
  ])(
    'redirects an administrator away from operational route %s before fetching operational data',
    async (route) => {
      let operationalRequestMade = false
      server.use(
        http.get('*/api/v1/auth/me', () =>
          HttpResponse.json({
            data: authFixture({ user: { role: 'ADMINISTRATOR' } }),
          }),
        ),
        http.get('*/api/v1/dashboard', () =>
          HttpResponse.json({
            data: {
              dashboard: {
                sections: {
                  administration: {
                    accounts: {},
                    configurationIssues: {},
                    health: { status: 'healthy' },
                  },
                },
              },
            },
          }),
        ),
        http.get('*/api/v1/admin/overview', () =>
          HttpResponse.json({
            data: {
              overview: {
                summary: { accounts: {}, health: { status: 'ok' } },
                departmentReadiness: [],
                telemetry: {},
              },
            },
          }),
        ),
        http.get('*/api/v1/admin/audit-logs', () =>
          HttpResponse.json({
            data: { audit: { events: [], pagination: { page: 1, limit: 8, total: 0, pages: 0 } } },
          }),
        ),
        http.get('*/api/v1/tickets', () => {
          operationalRequestMade = true
          return HttpResponse.json({ data: { tickets: [], pagination: {} } })
        }),
        http.get('*/api/v1/tickets/:ticketId', () => {
          operationalRequestMade = true
          return HttpResponse.json({ data: { ticket: {} } })
        }),
        http.get('*/api/v1/tickets/:ticketId/comments', () => {
          operationalRequestMade = true
          return HttpResponse.json({ data: { comments: [] } })
        }),
        http.get('*/api/v1/queue', () => {
          operationalRequestMade = true
          return HttpResponse.json({ data: { tickets: [], pagination: {} } })
        }),
        http.get('*/api/v1/assets', () => {
          operationalRequestMade = true
          return HttpResponse.json({ data: { assets: [], pagination: {} } })
        }),
        http.get('*/api/v1/assets/selectable', () => {
          operationalRequestMade = true
          return HttpResponse.json({ data: { assets: [] } })
        }),
        http.get('*/api/v1/catalog', () => {
          operationalRequestMade = true
          return HttpResponse.json({ data: { items: [] } })
        }),
        http.get('*/api/v1/reports/overview', () => {
          operationalRequestMade = true
          return HttpResponse.json({ data: { report: {} } })
        }),
        http.get('*/api/v1/notifications', () => HttpResponse.json({ data: { notifications: [], unreadTotal: 0 } })),
        http.get('*/api/v1/*', () => {
          operationalRequestMade = true
          return HttpResponse.json({ data: {} })
        }),
      )

      renderWithProviders(<AppRoutes />, { route })

      expect(
        await screen.findByRole('heading', { name: 'System Governance & Health Overview' }),
      ).toBeInTheDocument()
      expect(screen.queryByPlaceholderText(/search tickets/i)).not.toBeInTheDocument()
      expect(operationalRequestMade).toBe(false)
    },
  )

  it.each([
    ['tickets', 'TCK-0001'],
    ['assets', 'AST-0001'],
  ])('renders read-only administrator %s records without operational requests', async (kind, reference) => {
    let operationalRequestMade = false
    server.use(
      http.get('*/api/v1/auth/me', () => HttpResponse.json({ data: authFixture({ user: { role: 'ADMINISTRATOR' } }) })),
      http.get(`*/api/v1/admin/records/${kind}/record-1`, () => HttpResponse.json({ data: { record: {
        id: 'record-1', reference, assetTag: reference, title: 'Administrative record', status: kind === 'tickets' ? 'OPEN' : 'ASSIGNED',
      } } })),
      http.get('*/api/v1/tickets/*', () => { operationalRequestMade = true; return HttpResponse.json({ data: {} }) }),
      http.get('*/api/v1/assets/*', () => { operationalRequestMade = true; return HttpResponse.json({ data: {} }) }),
    )
    renderWithProviders(<AppRoutes />, { route: `/admin/${kind}/record-1` })
    expect(await screen.findByRole('heading', { name: reference })).toBeInTheDocument()
    expect(operationalRequestMade).toBe(false)
    expect(screen.queryByRole('button', { name: /resolve|assign|transfer/i })).not.toBeInTheDocument()
  })

  it.each([
    '/technician/employees',
    '/technician/tickets/sample-ticket',
    '/technician/my-tickets',
    '/technician/assets',
    '/technician/asset-transfers',
    '/technician/maintenance',
    '/technician/reports',
  ])(
    'redirects an unauthorized technician route %s before its API query',
    async (route) => {
      let unauthorizedRequestMade = false
      server.use(
        http.get('*/api/v1/auth/me', () =>
          HttpResponse.json({
            data: authFixture({ user: { role: 'TECHNICIAN' } }),
          }),
        ),
        http.get('*/api/v1/dashboard', () =>
          HttpResponse.json({
            data: { dashboard: { sections: { technician: {}, personal: {} } } },
          }),
        ),
        http.get('*/api/v1/admin/access-grants/directory', () => {
          unauthorizedRequestMade = true
          return HttpResponse.json({ data: { employees: [], departments: [] } })
        }),
        http.get('*/api/v1/tickets', () => {
          unauthorizedRequestMade = true
          return HttpResponse.json({ data: { tickets: [], pagination: {} } })
        }),
        http.get('*/api/v1/tickets/:ticketId', () => {
          unauthorizedRequestMade = true
          return HttpResponse.json({ data: { ticket: {} } })
        }),
        http.get('*/api/v1/queue', () => {
          unauthorizedRequestMade = true
          return HttpResponse.json({ data: { tickets: [], pagination: {} } })
        }),
        http.get('*/api/v1/assets', () => {
          unauthorizedRequestMade = true
          return HttpResponse.json({ data: { assets: [], pagination: {} } })
        }),
        http.get('*/api/v1/reports/overview', () => {
          unauthorizedRequestMade = true
          return HttpResponse.json({ data: { report: {} } })
        }),
      )

      renderWithProviders(<AppRoutes />, { route })

      expect(await screen.findByRole('heading', {
        name: 'Technician Dispatch Overview',
      })).toBeInTheDocument()
      expect(unauthorizedRequestMade).toBe(false)
    },
  )

  it('renders the technician overview under its role route', async () => {
    server.use(
      http.get('*/api/v1/auth/me', () =>
        HttpResponse.json({
          data: authFixture({ user: { role: 'TECHNICIAN' } }),
        }),
      ),
    )
    renderWithProviders(<AppRoutes />, { route: '/technician/overview' })

    expect(await screen.findByRole('heading', { name: 'Technician Dispatch Overview' })).toBeInTheDocument()
  })

  it('allows scoped asset viewing while hiding management actions', async () => {
    const identity = authFixture({ user: { role: 'TECHNICIAN' } })
    identity.permissions = [{
      id: 'support-1',
      capability: 'support',
      scope: { type: 'ORGANIZATION' },
    }]
    server.use(
      http.get('*/api/v1/auth/me', () =>
        HttpResponse.json({ data: identity }),
      ),
      http.get('*/api/v1/assets', () =>
        HttpResponse.json({ data: { assets: [], pagination: { page: 1, totalPages: 1, total: 0 } } }),
      ),
    )
    renderWithProviders(<AppRoutes />, { route: '/technician/assets' })

    expect(await screen.findByRole('heading', { name: 'IT Asset Inventory' }))
      .toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'All Assets' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Register Asset' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Employees & Departments' })).not.toBeInTheDocument()
  })

  it('allows technicians to open reports in their workspace', async () => {
    const identity = authFixture({ user: { role: 'TECHNICIAN' } })
    identity.permissions = [{
      id: 'reporting-read',
      capability: 'reporting_read',
      scope: { type: 'ORGANIZATION' },
    }]
    server.use(
      http.get('*/api/v1/auth/me', () =>
        HttpResponse.json({ data: identity }),
      ),
      http.get('*/api/v1/reports/overview', () =>
        HttpResponse.json({ data: { report: {} } }),
      ),
    )
    renderWithProviders(<AppRoutes />, { route: '/technician/reports' })

    expect(await screen.findByRole('heading', { name: 'Reports & Analytics' }))
      .toBeInTheDocument()
  })

  it('loads the catalog before querying selectable assets', async () => {
    server.use(
      http.get('*/api/v1/auth/me', () =>
        HttpResponse.json({
          data: authFixture({ user: { role: 'TECHNICIAN' } }),
        }),
      ),
      http.get('*/api/v1/catalog', () =>
        HttpResponse.json({
          data: {
            items: [
              {
                id: 'service-item-1',
                name: 'General IT Support',
                ticketType: 'INCIDENT',
                assetPolicy: 'NONE',
              },
            ],
          },
        }),
      ),
    )
    renderWithProviders(<AppRoutes />, { route: '/technician/submit-request' })

    expect(
      await screen.findByRole('option', {
        name: 'General IT Support (INCIDENT)',
      }),
    ).toBeInTheDocument()
  })

  it('restores a valid session before rendering protected content', async () => {
    server.use(
      http.get('*/api/v1/auth/me', () =>
        HttpResponse.json({ data: authFixture() }),
      ),
    )
    renderWithProviders(<AppRoutes />)

    expect(screen.getByLabelText('Loading your Deskflow session')).toBeInTheDocument()
    expect(screen.queryByText(/welcome back, synthetic requester/i)).not.toBeInTheDocument()
    expect(
      await screen.findByText(/welcome back, synthetic requester/i),
    ).toBeInTheDocument()
  })

  it('redirects an unauthenticated protected route to sign in', async () => {
    server.use(
      http.get('*/api/v1/auth/me', () =>
        HttpResponse.json(
          { error: { code: 'AUTHENTICATION_REQUIRED', message: 'Required' } },
          { status: 401 },
        ),
      ),
    )
    renderWithProviders(<AppRoutes />, { route: '/security' })

    expect(
      await screen.findByRole('heading', { name: 'Sign in to Lawflow' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Account & Security Settings' })).not.toBeInTheDocument()
  })

  it('returns to a safe intended page after sign in', async () => {
    const identity = authFixture()
    let signedIn = false
    server.use(
      http.get('*/api/v1/auth/me', () =>
        signedIn
          ? HttpResponse.json({ data: identity })
          : HttpResponse.json(
              { error: { code: 'AUTHENTICATION_REQUIRED', message: 'Required' } },
              { status: 401 },
            ),
      ),
      http.post('*/api/v1/auth/login', () => {
        signedIn = true
        return HttpResponse.json({ data: identity })
      }),
      http.get('*/api/v1/auth/sessions', () =>
        HttpResponse.json({ data: sessionsFixture() }),
      ),
    )
    const { user } = renderWithProviders(<AppRoutes />, { route: '/security' })
    await screen.findByRole('heading', { name: 'Sign in to Lawflow' })
    await user.type(screen.getByLabelText(/^Email address/i), 'requester@example.test')
    await user.type(screen.getByLabelText(/^Password/i), 'Synthetic-Password-1!')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(
      await screen.findByRole('heading', { name: 'Account & Security Settings' }),
    ).toBeInTheDocument()
  })

  it('restricts a forced-change identity to the password page', async () => {
    server.use(
      http.get('*/api/v1/auth/me', () =>
        HttpResponse.json({
          data: authFixture({ user: { mustChangePassword: true } }),
        }),
      ),
    )
    renderWithProviders(<AppRoutes />)

    expect(
      await screen.findByRole('heading', { name: 'Change your password' }),
    ).toBeInTheDocument()
    expect(screen.queryByText(/welcome back, synthetic requester/i)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign out instead' })).toBeInTheDocument()
  })

  it('rotates a forced-change session, clears private data, and resumes navigation', async () => {
    const forcedIdentity = authFixture({
      user: { mustChangePassword: true },
      csrfToken: 'forced-session-csrf',
    })
    const rotatedIdentity = authFixture({
      user: { mustChangePassword: false },
      session: { id: '507f1f77bcf86cd799439088' },
      csrfToken: 'rotated-session-csrf',
    })
    const queryClient = createAppQueryClient()
    let changed = false
    server.use(
      http.get('*/api/v1/auth/me', () =>
        HttpResponse.json({ data: changed ? rotatedIdentity : forcedIdentity }),
      ),
      http.post('*/api/v1/auth/change-password', async ({ request }) => {
        expect(request.headers.get('X-CSRF-Token')).toBe('forced-session-csrf')
        expect(await request.json()).toEqual({
          currentPassword: 'Current-Password-1!',
          newPassword: 'Updated-Password-2!',
        })
        changed = true
        return HttpResponse.json({ data: rotatedIdentity })
      }),
    )
    const { user } = renderWithProviders(<AppRoutes />, { queryClient })
    await screen.findByRole('heading', { name: 'Change your password' })
    queryClient.setQueryData(ticketKeys.detail('old-private-ticket'), {
      title: 'Old private ticket',
    })
    await user.type(screen.getByLabelText(/^Current password/i), 'Current-Password-1!')
    await user.type(screen.getByLabelText(/^New password/i), 'Updated-Password-2!')
    await user.type(
      screen.getByLabelText(/^Confirm new password/i),
      'Updated-Password-2!',
    )
    await user.click(screen.getByRole('button', { name: 'Set new password' }))

    expect(await screen.findByText(/welcome back, synthetic requester/i)).toBeInTheDocument()
    expect(getCsrfToken()).toBe('rotated-session-csrf')
    expect(queryClient.getQueryData(ticketKeys.detail('old-private-ticket'))).toBeUndefined()
    expect(screen.queryByRole('heading', { name: 'Change your password' })).not.toBeInTheDocument()
  })

  it('renders the not-found fallback after authentication bootstrap', async () => {
    server.use(
      http.get('*/api/v1/auth/me', () =>
        HttpResponse.json(
          { error: { code: 'AUTHENTICATION_REQUIRED', message: 'Required' } },
          { status: 401 },
        ),
      ),
    )
    renderWithProviders(<AppRoutes />, { route: '/not-a-real-route' })

    expect(
      await screen.findByRole('heading', { name: 'Page not found' }),
    ).toBeInTheDocument()
  })
})
