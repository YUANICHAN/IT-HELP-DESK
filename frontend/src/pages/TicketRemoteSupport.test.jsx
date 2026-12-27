import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { AppRoutes } from '../app/router.jsx'
import { authFixture } from '../test/fixtures/auth.js'
import { renderWithProviders } from '../test/renderWithProviders.jsx'
import { server } from '../test/server.js'

function renderTicket({ role = 'TECHNICIAN', status = 'OPEN' } = {}) {
  const identity = authFixture({ user: { role, departmentId: 'dept-1' } })
  identity.permissions = [{ id: 'support-1', capability: 'support', scope: { type: 'DEPARTMENT', departmentId: 'dept-1' } }]
  const ticket = {
    id: 'remote-ticket', reference: 'INC-1043', title: 'Remote desktop help',
    description: 'Unable to open an application.', type: 'INCIDENT',
    priority: 'P2', urgency: 'HIGH', impact: 'LOW', status, version: 1,
    requester: identity.user, requesterDepartment: { id: 'dept-1', name: 'Operations' },
    submittedAt: '2026-12-25T01:00:00Z', updatedAt: '2026-12-25T01:00:00Z',
    assetSnapshots: [
      { assetId: 'asset-1', assetTag: 'IT-001', category: 'LAPTOP' },
      { assetId: 'asset-2', assetTag: 'IT-002', category: 'DESKTOP' },
    ],
  }
  server.use(
    http.get('*/api/v1/auth/me', () => HttpResponse.json({ data: identity })),
    http.get('*/api/v1/tickets/remote-ticket', () => HttpResponse.json({ data: { ticket } })),
    http.get('*/api/v1/tickets/remote-ticket/comments', () => HttpResponse.json({ data: { comments: [] } })),
    http.get('*/api/v1/tickets/remote-ticket/events', () => HttpResponse.json({ data: { events: [] } })),
  )
  const basePath = role === 'EMPLOYEE' ? '/employee' : role === 'ADMINISTRATOR' ? '/admin' : '/technician'
  renderWithProviders(<AppRoutes />, { route: `${basePath}/tickets/remote-ticket` })
}

describe('ticket remote support', () => {
  it('posts the selected asset with CSRF, displays the iframe and removes it on close', async () => {
    const user = userEvent.setup()
    const nodeId = '$RqJ@bnMKfLOWVTiqEgMM3VXnoE$mnBByLgi73B7ag@hCGD5FhiaiwlIchDSpCkQ'
    const url = `https://mesh.example.test/?viewmode=11&gotonode=${nodeId}&hide=15`
    server.use(http.post('*/api/v1/tickets/remote-ticket/remote-session', async ({ request }) => {
      expect(request.headers.get('X-CSRF-Token')).toBe('synthetic-csrf-token')
      expect(await request.json()).toEqual({ assetId: 'asset-2' })
      return HttpResponse.json({ data: { url, assetId: 'asset-2', assetTag: 'IT-002', model: 'Desktop', expiresInSeconds: null } })
    }))
    renderTicket()
    const buttons = await screen.findAllByRole('button', { name: 'Remote Support' })
    await user.click(buttons[1])
    const dialog = await screen.findByRole('dialog', { name: 'Remote support for IT-002' })
    expect(within(dialog).getByTitle('Remote support session for IT-002')).toHaveAttribute('src', url)
    expect(within(dialog).getByTitle('Remote support session for IT-002')).toHaveAttribute('referrerpolicy', 'no-referrer')
    expect(within(dialog).getByRole('link', { name: 'Open in tab' })).toHaveAttribute('href', url)
    await user.click(within(dialog).getByRole('button', { name: 'Close Session' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByTitle('Remote support session for IT-002')).not.toBeInTheDocument()
  })

  it('shows the server error when the linked asset has no remote node', async () => {
    server.use(http.post('*/api/v1/tickets/remote-ticket/remote-session', () => HttpResponse.json({ error: {
      code: 'REMOTE_NODE_UNASSIGNED', message: 'Asset IT-001 does not have a MeshCentral Node ID assigned.',
    } }, { status: 422 })))
    renderTicket()
    await userEvent.click((await screen.findAllByRole('button', { name: 'Remote Support' }))[0])
    expect(await screen.findByText('Asset IT-001 does not have a MeshCentral Node ID assigned.')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it.each(['CLOSED', 'CANCELLED'])('hides remote support for %s tickets', async (status) => {
    renderTicket({ status })
    await screen.findByText('IT-001')
    expect(screen.queryByRole('button', { name: 'Remote Support' })).not.toBeInTheDocument()
  })

  it('hides remote support from employees', async () => {
    renderTicket({ role: 'EMPLOYEE' })
    await screen.findByText('IT-001')
    expect(screen.queryByRole('button', { name: 'Remote Support' })).not.toBeInTheDocument()
  })
})
