import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { renderWithProviders } from '../../test/renderWithProviders.jsx'
import { server } from '../../test/server.js'
import { authFixture } from '../../test/fixtures/auth.js'
import { AppRoutes } from '../../app/router.jsx'
import AdminOverviewPage from './AdminOverviewPage.jsx'
import AdminAuditLogsPage from './AdminAuditLogsPage.jsx'

describe('audit actor identities', () => {
  it('filters ticket history by the clicked record and opens its exact detail when authorized', async () => {
    const ticketId = '507f1f77bcf86cd799439111'
    const otherId = '507f1f77bcf86cd799439112'
    const identity = authFixture({ user: { role: 'ADMINISTRATOR', departmentId: 'dept-1' } })
    identity.permissions = [{ id: 'supervise-1', capability: 'department_supervise', scope: { type: 'DEPARTMENT', departmentId: 'dept-1' } }]
    const events = [
      { id: 'created', eventType: 'TICKET_CREATED', ticket: { id: ticketId, reference: 'INC-1042', canOpen: true } },
      { id: 'resolved', eventType: 'TICKET_RESOLVED', ticket: { id: ticketId, reference: 'INC-1042', canOpen: true } },
      { id: 'other', eventType: 'TICKET_CREATED', ticket: { id: otherId, reference: 'INC-1043', canOpen: false } },
    ].map((event) => ({ ...event, category: 'TICKET', outcome: 'SUCCESS', occurredAt: '2026-12-15T01:00:00Z' }))
    const requests = []
    server.use(
      http.get('*/api/v1/auth/me', () => HttpResponse.json({ data: identity })),
      http.get('*/api/v1/admin/audit-logs', ({ request }) => {
        const id = new URL(request.url).searchParams.get('ticketId')
        requests.push(id)
        const rows = events.filter((event) => !id || event.ticket.id === id)
        return HttpResponse.json({ data: { audit: { events: rows, pagination: { page: 1, pages: 1, total: rows.length } } } })
      }),
      http.get(`*/api/v1/tickets/${ticketId}`, () => HttpResponse.json({ data: { ticket: {
        id: ticketId, reference: 'INC-1042', title: 'The selected audit ticket', description: 'Synthetic details.',
        requester: { id: 'requester', displayName: 'Alex Rivera' }, requesterDepartment: { name: 'Operations' },
        status: 'CLOSED', version: 1, priority: 'P2', type: 'INCIDENT', submittedAt: '2026-12-15T01:00:00Z',
      } } })),
      http.get(`*/api/v1/tickets/${ticketId}/comments`, () => HttpResponse.json({ data: { comments: [] } })),
      http.get(`*/api/v1/tickets/${ticketId}/events`, () => HttpResponse.json({ data: { events: [] } })),
    )
    const { user } = renderWithProviders(<AppRoutes />, { route: '/admin/audit-logs' })
    await user.click((await screen.findAllByRole('link', { name: 'INC-1042' }))[0])
    await waitFor(() => expect(requests).toContain(ticketId))
    await waitFor(() => expect(screen.queryByRole('link', { name: 'INC-1043' })).not.toBeInTheDocument())
    expect(screen.getByRole('button', { name: 'Show all tickets' })).toBeInTheDocument()
    await user.selectOptions(screen.getByRole('combobox', { name: 'Filter audit category' }), 'TICKET')
    const detail = screen.getAllByRole('link', { name: 'Open ticket details' })[0]
    expect(detail).toHaveAttribute('href', `/technician/tickets/${ticketId}`)
    await user.click(detail)
    expect(await screen.findByRole('heading', { name: 'The selected audit ticket' })).toBeInTheDocument()
  })

  it.each([
    ['overview', AdminOverviewPage],
    ['full audit history', AdminAuditLogsPage],
  ])('shows photos, initials, and departments on the %s page', async (_view, Page) => {
    const actors = [
      { displayName: 'Alex Rivera', avatarUrl: '/uploads/avatars/alex.webp', department: { name: 'Operations' } },
      { displayName: 'Blair Chen', profilePictureUrl: '/uploads/avatars/blair.webp' },
      { displayName: 'Casey Morgan' },
      null,
    ]
    server.use(
      http.get('*/api/v1/auth/me', () => HttpResponse.json({ data: authFixture({ user: { role: 'ADMINISTRATOR' } }) })),
      http.get('*/api/v1/admin/overview', () => HttpResponse.json({ data: { overview: {} } })),
      http.get('*/api/v1/admin/audit-logs', () => HttpResponse.json({ data: { audit: {
        events: actors.map((actor, index) => ({
          id: `event-${index}`, actor, eventType: 'LOGIN', category: 'AUTH', outcome: 'SUCCESS',
          occurredAt: '2026-12-15T01:00:00Z',
        })),
        pagination: { page: 1, pages: 1, total: actors.length },
      } } })),
    )
    renderWithProviders(<Page />, { withAuth: true })

    const alex = await screen.findByRole('cell', { name: 'Alex Rivera Operations' })
    expect(alex.querySelector('img')).toHaveAttribute('src', '/uploads/avatars/alex.webp')
    fireEvent.error(alex.querySelector('img'))
    expect(within(alex).getByText('AR')).toBeInTheDocument()
    expect(within(alex).getByText('Operations')).toBeInTheDocument()
    expect(alex.querySelector('img')).toBeNull()

    const blair = screen.getByRole('cell', { name: 'Blair Chen' })
    expect(blair.querySelector('img')).toHaveAttribute('src', '/uploads/avatars/blair.webp')
    expect(within(screen.getByRole('cell', { name: 'Casey Morgan' })).getByText('CM')).toBeInTheDocument()
    expect(within(screen.getByRole('cell', { name: 'System' })).getByText('S')).toBeInTheDocument()
  })
})
