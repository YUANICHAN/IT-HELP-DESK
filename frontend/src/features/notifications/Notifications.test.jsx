import { act, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '../../app/router.jsx'
import { notificationKeys } from '../../shared/api/queryKeys.js'
import { authFixture } from '../../test/fixtures/auth.js'
import { renderWithProviders } from '../../test/renderWithProviders.jsx'
import { server } from '../../test/server.js'
import { presentNotification } from './notificationPresentation.js'

const opened = {
  id: 'notification-1', eventType: 'TICKET_CREATED', title: 'New ticket opened', priority: 'P1',
  metadata: { reference: 'INC-1042', priority: 'P1' },
  resource: { type: 'TICKET', id: 'ticket-1', link: '/api/v1/tickets/ticket-1' },
  deliveredAt: '2026-12-15T01:00:00Z', readAt: null,
}
const audio = { starts: [] }

beforeEach(() => {
  audio.starts = []
  localStorage.removeItem('deskcore:alert-sound:technician-1')
  vi.stubGlobal('AudioContext', class {
    state = 'running'
    currentTime = 0
    destination = {}
    resume = async () => {}
    close = async () => {}
    createOscillator() {
      return {
        frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect() {}, disconnect() {}, stop() {}, start(time) { audio.starts.push(time) },
      }
    }
    createGain() {
      return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, disconnect() {} }
    }
  })
})
afterEach(() => vi.unstubAllGlobals())

function renderFeed(route = '/technician/tickets', initial = []) {
  const identity = authFixture({ user: { id: 'technician-1', role: 'TECHNICIAN', departmentId: 'dept-1' } })
  identity.permissions = [{ id: 'support-1', capability: 'support', scope: { type: 'DEPARTMENT', departmentId: 'dept-1' } }]
  const state = { notifications: initial.map((notification) => ({ ...notification })), reads: [], detailReads: [] }
  server.use(
    http.get('*/api/v1/auth/me', () => HttpResponse.json({ data: identity })),
    http.get('*/api/v1/notifications', () => HttpResponse.json({ data: {
      notifications: state.notifications,
      unreadTotal: state.notifications.filter((notification) => !notification.readAt).length,
      pagination: { page: 1, pages: 1, total: state.notifications.length },
    } })),
    http.post('*/api/v1/notifications/:id/read', ({ params }) => {
      state.reads.push(params.id)
      const notification = state.notifications.find((item) => item.id === params.id)
      notification.readAt = '2026-12-15T02:00:00Z'
      return HttpResponse.json({ data: { notification } })
    }),
    http.get('*/api/v1/tickets', () => HttpResponse.json({ data: { tickets: [], pagination: { total: 0 } } })),
    http.get('*/api/v1/tickets/:id', ({ params }) => {
      state.detailReads.push(params.id)
      return HttpResponse.json({ data: { ticket: {
        id: params.id, reference: 'INC-1042', title: `Details for ${params.id}`, description: 'Synthetic ticket details.',
        status: 'NEW', priority: 'P1', urgency: 'HIGH', impact: 'HIGH', version: 1, type: 'INCIDENT',
        requester: { id: 'requester-1', displayName: 'Alex Rivera' },
        requesterDepartment: { id: 'dept-1', name: 'Operations' }, submittedAt: opened.deliveredAt, updatedAt: opened.deliveredAt,
      } } })
    }),
    http.get('*/api/v1/tickets/:id/comments', () => HttpResponse.json({ data: { comments: [] } })),
    http.get('*/api/v1/tickets/:id/events', () => HttpResponse.json({ data: { events: [] } })),
  )
  return { ...renderWithProviders(<AppRoutes />, { route }), state }
}

async function baseline(queryClient) {
  await waitFor(() => expect(queryClient.getQueryData(notificationKeys.list({ page: 1, limit: 50, recipientId: 'technician-1' }))).toBeDefined())
}

async function refresh(queryClient) {
  await act(async () => { await queryClient.invalidateQueries({ queryKey: notificationKeys.lists() }) })
}

describe('live ticket notifications', () => {
  it('shows a critical popup and two-pulse sound once, then opens only the linked ticket and marks that alert read', async () => {
    const { state, queryClient, user } = renderFeed()
    await baseline(queryClient)
    await user.click(screen.getByRole('button', { name: 'Notifications' }))
    state.notifications = [{ ...opened }]
    await refresh(queryClient)
    const popup = await screen.findByRole('alert')
    expect(within(popup).getByText('New ticket opened')).toBeInTheDocument()
    expect(within(popup).getByText('INC-1042 · Critical priority')).toBeInTheDocument()
    expect(audio.starts).toEqual([0, 0.24])
    await refresh(queryClient)
    expect(screen.getAllByRole('alert')).toHaveLength(1)
    expect(audio.starts).toHaveLength(2)
    await user.click(within(popup).getByRole('button', { name: 'Open ticket' }))
    expect(await screen.findByRole('heading', { name: 'Details for ticket-1' })).toBeInTheDocument()
    await waitFor(() => expect(state.reads).toEqual(['notification-1']))
    expect(state.detailReads).toEqual(['ticket-1'])
  })

  it('remembers muting and retains the critical visual popup without playing audio', async () => {
    const { state, queryClient, user } = renderFeed()
    await baseline(queryClient)
    await user.click(screen.getByRole('button', { name: 'Notifications' }))
    const sound = screen.getByRole('button', { name: 'Critical alert sound' })
    await user.click(sound)
    expect(sound).toHaveAttribute('aria-pressed', 'false')
    expect(localStorage.getItem('deskcore:alert-sound:technician-1')).toBe('off')
    state.notifications = [{ ...opened }]
    await refresh(queryClient)
    expect(await screen.findByRole('alert')).toHaveTextContent('New ticket opened')
    expect(audio.starts).toHaveLength(0)
  })

  it('uses the API resource shape for bell and notification-page links without replaying old unread alerts', async () => {
    const { state, queryClient, user } = renderFeed('/technician/notifications', [opened])
    await baseline(queryClient)
    const record = await screen.findByRole('link', { name: 'Open record' })
    expect(record).toHaveAttribute('href', '/technician/tickets/ticket-1')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'New ticket opened' }))
    expect(await screen.findByRole('heading', { name: 'Details for ticket-1' })).toBeInTheDocument()
    await waitFor(() => expect(state.reads).toEqual(['notification-1']))
  })

  it('marks all permitted notifications read through the bulk endpoint', async () => {
    const { state, queryClient, user } = renderFeed('/technician/notifications', [opened])
    let bulkReads = 0
    server.use(http.post('*/api/v1/notifications/read-all', () => {
      bulkReads += 1
      state.notifications.forEach((notification) => { notification.readAt = '2026-12-15T02:00:00Z' })
      return HttpResponse.json({ data: { updated: state.notifications.length } })
    }))
    await baseline(queryClient)
    await user.click(await screen.findByRole('button', { name: 'Mark all as read' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Mark all as read' })).not.toBeInTheDocument())
    expect(bulkReads).toBe(1)
    expect(state.reads).toHaveLength(0)
  })

  it('does not build a link when the API withholds resource access, including legacy fallback fields', () => {
    const notification = presentNotification({ ...opened, resource: { type: 'TICKET', id: 'ticket-1' }, ticketId: 'ticket-2' }, 'TECHNICIAN')
    expect(notification.to).toBeNull()
    expect(presentNotification(opened, 'ADMINISTRATOR').to).toBe('/technician/tickets/ticket-1')
    expect(presentNotification(opened, 'EMPLOYEE').to).toBe('/employee/tickets/ticket-1')
  })
})
