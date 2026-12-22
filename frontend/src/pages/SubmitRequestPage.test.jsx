import { screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { AppRoutes } from '../app/router.jsx'
import { authFixture } from '../test/fixtures/auth.js'
import { renderWithProviders } from '../test/renderWithProviders.jsx'
import { server } from '../test/server.js'

const service = { id: 'service-1', name: 'Equipment support', ticketType: 'INCIDENT', assetPolicy: 'NONE', allowedUrgencies: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] }

function renderRequest(role = 'EMPLOYEE', items = [service]) {
  const identity = authFixture({ user: { role, departmentId: 'dept-1' } })
  identity.permissions = role === 'EMPLOYEE' ? [] : [{ id: 'support-1', capability: 'support', scope: { type: 'DEPARTMENT', departmentId: 'dept-1' } }]
  const state = { submissions: [], ticket: null }
  server.use(
    http.get('*/api/v1/auth/me', () => HttpResponse.json({ data: identity })),
    http.get('*/api/v1/catalog', () => HttpResponse.json({ data: { items } })),
    http.post('*/api/v1/tickets', async ({ request }) => {
      const payload = await request.json()
      state.submissions.push(payload)
      state.ticket = {
        ...payload, id: 'created-ticket', reference: 'INC-1042', version: 0, status: 'NEW', type: 'INCIDENT',
        impact: 'MEDIUM', priority: { CRITICAL: 'P1', HIGH: 'P2', MEDIUM: 'P3', LOW: 'P4' }[payload.urgency],
        requester: identity.user, requesterDepartment: { name: 'Operations' },
        submittedAt: '2026-12-15T01:00:00Z', updatedAt: '2026-12-15T01:00:00Z',
      }
      return HttpResponse.json({ data: { ticket: state.ticket } }, { status: 201 })
    }),
    http.get('*/api/v1/tickets/created-ticket', () => HttpResponse.json({ data: { ticket: state.ticket } })),
    http.get('*/api/v1/tickets/created-ticket/comments', () => HttpResponse.json({ data: { comments: [] } })),
    http.get('*/api/v1/tickets/created-ticket/events', () => HttpResponse.json({ data: { events: [] } })),
  )
  const basePath = role === 'EMPLOYEE' ? '/employee' : '/technician'
  return { ...renderWithProviders(<AppRoutes />, { route: `${basePath}/submit-request` }), state }
}

async function fillRequest(user) {
  await user.type(screen.getByRole('textbox', { name: /Subject/ }), 'Office network unavailable')
  await user.type(screen.getByRole('textbox', { name: /Detailed Description/ }), 'All office work is blocked by the network outage and requires urgent assistance.')
}

describe('service request urgency', () => {
  it.each(['EMPLOYEE', 'TECHNICIAN', 'ADMINISTRATOR'])('submits Critical and opens the created ticket for %s', async (role) => {
    const { user, state } = renderRequest(role)
    const urgency = await screen.findByRole('combobox', { name: /Urgency Level/ })
    await screen.findByRole('option', { name: /Equipment support/ })
    await user.selectOptions(urgency, 'CRITICAL')
    await fillRequest(user)
    await user.click(screen.getByRole('button', { name: 'Submit Service Ticket' }))
    expect(await screen.findByRole('heading', { name: 'Office network unavailable' })).toBeInTheDocument()
    expect(state.submissions).toHaveLength(1)
    expect(state.submissions[0]).toMatchObject({ serviceItemId: service.id, urgency: 'CRITICAL' })
    const properties = screen.getByRole('heading', { name: 'Ticket Properties' }).parentElement
    expect(within(properties).getByText('Critical', { exact: true })).toBeInTheDocument()
    expect(within(properties).getByText('CRITICAL / MEDIUM')).toBeInTheDocument()
    expect(screen.queryByText('Urgency is not supported.')).not.toBeInTheDocument()
  })

  it('shows only selected-service supported urgencies and never submits a stale unsupported selection', async () => {
    const restricted = { ...service, id: 'restricted', name: 'Routine support', allowedUrgencies: ['LOW', 'HIGH'] }
    const { user, state } = renderRequest('EMPLOYEE', [service, restricted])
    await screen.findByRole('option', { name: /Equipment support/ })
    const urgency = screen.getByRole('combobox', { name: /Urgency Level/ })
    await user.selectOptions(urgency, 'CRITICAL')
    await user.selectOptions(screen.getByRole('combobox', { name: /Service Catalog Item/ }), restricted.id)
    expect(within(urgency).getAllByRole('option').map((option) => option.value)).toEqual(['LOW', 'HIGH'])
    expect(urgency).toHaveValue('LOW')
    await fillRequest(user)
    await user.click(screen.getByRole('button', { name: 'Submit Service Ticket' }))
    await screen.findByRole('heading', { name: 'Office network unavailable' })
    expect(state.submissions[0]).toMatchObject({ serviceItemId: restricted.id, urgency: 'LOW' })
  })

  it('blocks submission when a service declares no supported urgency levels', async () => {
    renderRequest('EMPLOYEE', [{ ...service, allowedUrgencies: [] }])
    await screen.findByRole('option', { name: /Equipment support/ })
    expect(screen.getByRole('combobox', { name: /Urgency Level/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Submit Service Ticket' })).toBeDisabled()
  })
})
