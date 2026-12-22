import { screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { AppRoutes } from '../app/router.jsx'
import { authFixture } from '../test/fixtures/auth.js'
import { renderWithProviders } from '../test/renderWithProviders.jsx'
import { server } from '../test/server.js'

const requester = { id: 'requester-1', displayName: 'Alex Rivera', avatarUrl: '/uploads/avatars/alex.webp' }
const resolver = { id: 'original-resolver', displayName: 'Original Resolver', avatarUrl: '/uploads/avatars/resolver.webp' }
const resolution = {
  summary: 'Restored the network connection.', code: 'FIXED', resolvedBy: resolver.id,
  resolvedByUser: resolver, resolvedAt: '2026-12-15T01:00:00Z',
}

function renderClosure(overrides = {}) {
  const identity = authFixture({ user: { role: 'TECHNICIAN', departmentId: 'dept-1' } })
  identity.permissions = [{ id: 'support-1', capability: 'support', scope: { type: 'DEPARTMENT', departmentId: 'dept-1' } }]
  const ticket = {
    id: 'closed-ticket', reference: 'INC-1042', title: 'Network connection issue',
    description: 'Unable to connect to the office network.', type: 'INCIDENT',
    priority: 'P2', urgency: 'HIGH', impact: 'LOW', status: 'CLOSED', version: 7,
    requester, assignee: { id: 'current-technician', displayName: 'Current Technician' },
    requesterDepartment: { id: 'dept-1', name: 'Operations' }, resolution,
    closedBy: requester, closedAt: '2026-12-15T02:00:00Z',
    submittedAt: '2026-12-14T01:00:00Z', updatedAt: '2026-12-15T02:00:00Z',
    ...overrides,
  }
  server.use(
    http.get('*/api/v1/auth/me', () => HttpResponse.json({ data: identity })),
    http.get('*/api/v1/tickets/closed-ticket', () => HttpResponse.json({ data: { ticket } })),
    http.get('*/api/v1/tickets/closed-ticket/comments', () => HttpResponse.json({ data: { comments: [] } })),
    http.get('*/api/v1/tickets/closed-ticket/events', () => HttpResponse.json({ data: { events: [] } })),
  )
  renderWithProviders(<AppRoutes />, { route: '/technician/tickets/closed-ticket' })
}

describe('ticket resolution and closure attribution', () => {
  it('displays the recorded resolver and confirming user with photos and timestamps', async () => {
    renderClosure()
    const resolved = (await screen.findByText('Resolved by', { selector: 'dt' })).parentElement
    expect(within(resolved).getByText('Original Resolver')).toBeInTheDocument()
    expect(within(resolved).queryByText('Current Technician')).not.toBeInTheDocument()
    expect(resolved.querySelector('img')).toHaveAttribute('src', resolver.avatarUrl)
    expect(resolved.querySelector('time')).toHaveAttribute('datetime', '2026-12-15T01:00:00.000Z')
    const closed = screen.getByText('Confirmed & closed by', { selector: 'dt' }).parentElement
    expect(within(closed).getByText('Alex Rivera')).toBeInTheDocument()
    expect(closed.querySelector('img')).toHaveAttribute('src', requester.avatarUrl)
    expect(closed.querySelector('time')).toHaveAttribute('datetime', '2026-12-15T02:00:00.000Z')
    expect(screen.queryByText('Closure recorded on behalf of the requester.')).not.toBeInTheDocument()
  })

  it('shows pending requester confirmation for a resolved ticket', async () => {
    renderClosure({ status: 'RESOLVED', closedBy: null, closedAt: null })
    expect(await screen.findByText('Awaiting requester confirmation')).toBeInTheDocument()
    expect(screen.getByText('Resolved by', { selector: 'dt' })).toBeInTheDocument()
    expect(screen.queryByText('Confirmed & closed by', { selector: 'dt' })).not.toBeInTheDocument()
  })

  it('does not infer missing historical actors from the current assignee or requester', async () => {
    renderClosure({ resolution: { ...resolution, resolvedByUser: null }, closedBy: null })
    const resolved = (await screen.findByText('Resolved by', { selector: 'dt' })).parentElement
    expect(within(resolved).getByText('User unavailable')).toBeInTheDocument()
    const closed = screen.getByText('Confirmed & closed by', { selector: 'dt' }).parentElement
    expect(within(closed).getByText('Not recorded')).toBeInTheDocument()
    expect(within(closed).queryByText('Alex Rivera')).not.toBeInTheDocument()
  })

  it('identifies a support-recorded closure without attributing it to the requester', async () => {
    renderClosure({ closedBy: { id: 'triage-1', displayName: 'Sam Support' } })
    const closed = (await screen.findByText('Confirmed & closed by', { selector: 'dt' })).parentElement
    expect(within(closed).getByText('Sam Support')).toBeInTheDocument()
    expect(within(closed).getByText('SS')).toBeInTheDocument()
    expect(screen.getByText('Closure recorded on behalf of the requester.')).toBeInTheDocument()
  })
})
