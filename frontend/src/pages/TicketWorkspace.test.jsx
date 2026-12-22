import { screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { AppRoutes } from '../app/router.jsx'
import { authFixture } from '../test/fixtures/auth.js'
import { renderWithProviders } from '../test/renderWithProviders.jsx'
import { server } from '../test/server.js'

describe('ticket workspace navigation', () => {
  it.each([
    ['ADMINISTRATOR', '/technician/tickets', '/technician', 'All Service Tickets'],
    ['ADMINISTRATOR', '/technician/my-tickets', '/technician', 'My Assigned Queue'],
    ['TECHNICIAN', '/technician/tickets', '/technician', 'All Service Tickets'],
    ['EMPLOYEE', '/employee/tickets', '/employee', 'My Submitted Tickets'],
  ])('keeps reference, subject, and back links in the active workspace for %s at %s', async (role, route, basePath, pageTitle) => {
    const identity = authFixture({ user: { role, departmentId: 'dept-1' } })
    identity.permissions = role === 'EMPLOYEE' ? [] : [{
      id: 'support-1', capability: 'support', scope: { type: 'DEPARTMENT', departmentId: 'dept-1' },
    }]
    let ticket = {
      id: 'ticket-1', reference: 'INC-1042', title: 'Network connection issue',
      description: 'Unable to connect to the office network.', status: 'ASSIGNED', version: 7,
      type: 'INCIDENT', priority: 'P2', urgency: 'HIGH', impact: 'LOW',
      requester: { id: 'requester-1', displayName: 'Alex Rivera' },
      assignee: { id: 'technician-1', displayName: 'Morgan Chen' },
      requesterDepartment: { id: 'dept-1', name: 'Operations' },
      submittedAt: '2026-12-15T01:00:00Z', updatedAt: '2026-12-15T02:00:00Z',
      assetSnapshots: [{ assetId: 'asset-1', assetTag: 'AST-001', model: 'ThinkPad T14' }],
    }
    const workCommands = []
    const listResponse = () => HttpResponse.json({ data: {
      tickets: [ticket], pagination: { page: 1, totalPages: 1, total: 1 },
    } })
    server.use(
      http.get('*/api/v1/auth/me', () => HttpResponse.json({ data: identity })),
      http.get('*/api/v1/tickets', listResponse),
      http.get('*/api/v1/queue', listResponse),
      http.get('*/api/v1/tickets/ticket-1', () => HttpResponse.json({ data: { ticket } })),
      http.get('*/api/v1/tickets/ticket-1/comments', () => HttpResponse.json({ data: { comments: [] } })),
      http.get('*/api/v1/tickets/ticket-1/events', () => HttpResponse.json({ data: { events: [] } })),
      http.post('*/api/v1/tickets/ticket-1/start', async ({ request }) => {
        workCommands.push(await request.json())
        ticket = { ...ticket, status: 'IN_PROGRESS', version: 8 }
        return HttpResponse.json({ data: { ticket } })
      }),
    )
    const { user } = renderWithProviders(<AppRoutes />, { route })

    await screen.findByRole('heading', { name: pageTitle })
    const reference = await screen.findByRole('link', { name: 'INC-1042' })
    expect(reference).toHaveAttribute('href', `${basePath}/tickets/ticket-1`)
    expect(screen.getByRole('link', { name: 'Network connection issue' })).toHaveAttribute('href', `${basePath}/tickets/ticket-1`)
    expect(screen.getByRole('link', { name: 'New Ticket' })).toHaveAttribute('href', `${basePath}/submit-request`)
    await user.click(reference)
    await screen.findByRole('heading', { name: 'Network connection issue' })
    const back = screen.getByRole('link', { name: 'Back to tickets' })
    expect(back).toHaveAttribute('href', `${basePath}/tickets`)
    if (role !== 'EMPLOYEE') {
      expect(screen.getByRole('link', { name: 'Inspect Asset Record' })).toHaveAttribute('href', `${basePath}/assets/asset-1`)
    }
    await user.click(back)
    await screen.findByRole('heading', { name: role === 'EMPLOYEE' ? 'My Submitted Tickets' : 'All Service Tickets' })
    await user.click(await screen.findByRole('link', { name: 'Network connection issue' }))
    expect(await screen.findByRole('heading', { name: 'Network connection issue' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'System Governance & Health Overview' })).not.toBeInTheDocument()
    if (role !== 'EMPLOYEE') {
      await user.click(screen.getByRole('button', { name: 'Start Work' }))
      expect(await screen.findByRole('button', { name: 'Resolve Ticket' })).toBeInTheDocument()
      expect(workCommands).toEqual([{ expectedVersion: 7 }])
    } else {
      expect(screen.queryByRole('button', { name: 'Start Work' })).not.toBeInTheDocument()
    }
  })
})
