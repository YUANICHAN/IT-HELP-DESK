import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { AppRoutes } from '../app/router.jsx'
import { authFixture } from '../test/fixtures/auth.js'
import { renderWithProviders } from '../test/renderWithProviders.jsx'
import { server } from '../test/server.js'

const requester = { id: 'requester-1', displayName: 'Alex Rivera', avatarUrl: '/uploads/avatars/alex.webp' }
const technician = { id: 'technician-1', displayName: 'Morgan Chen', avatarUrl: '/uploads/avatars/morgan.webp' }
const initialComments = [
  { id: 'message-1', author: requester, visibility: 'PUBLIC', body: 'My laptop cannot connect.', createdAt: '2026-12-14T12:00:00Z' },
  { id: 'message-2', author: technician, visibility: 'PUBLIC', body: 'Please restart the network adapter.', createdAt: '2026-12-15T12:00:00Z' },
  { id: 'message-3', author: { id: 'another-user', displayName: 'Casey Grey' }, visibility: 'PUBLIC', body: 'The connection is stable now.', createdAt: '2026-12-15T12:01:00Z' },
  { id: 'message-4', author: technician, visibility: 'INTERNAL', body: 'Check the private diagnostics.', createdAt: '2026-12-15T12:02:00Z' },
]

function renderConversation(role = 'TECHNICIAN') {
  const identity = authFixture({ user: {
    ...(role === 'EMPLOYEE' ? requester : technician), role, departmentId: 'dept-1',
  } })
  identity.permissions = role === 'EMPLOYEE' ? [] : [
    { id: 'support-1', capability: 'support', scope: { type: 'DEPARTMENT', departmentId: 'dept-1' } },
  ]
  const state = {
    ticket: {
      id: 'conversation-ticket', reference: 'INC-1042', title: 'Network connection issue',
      description: 'Unable to connect to the office network.', requester, assignee: technician,
      requesterDepartment: { id: 'dept-1', name: 'Operations' }, status: 'IN_PROGRESS',
      priority: 'P2', urgency: 'HIGH', impact: 'LOW', version: 7, type: 'INCIDENT',
      submittedAt: '2026-12-14T12:00:00Z', updatedAt: '2026-12-15T12:00:00Z',
    },
    comments: [...initialComments], submissions: [],
  }
  const commentsResponse = () => {
    const comments = state.comments.filter((message) => role !== 'EMPLOYEE' || message.visibility === 'PUBLIC')
    return HttpResponse.json({ data: { comments, pagination: { total: comments.length } } })
  }
  server.use(
    http.get('*/api/v1/auth/me', () => HttpResponse.json({ data: identity })),
    http.get('*/api/v1/tickets/conversation-ticket', () => HttpResponse.json({ data: { ticket: state.ticket } })),
    http.get('*/api/v1/tickets/conversation-ticket/comments', commentsResponse),
    http.get('*/api/v1/tickets/conversation-ticket/events', () => HttpResponse.json({ data: { events: [
      { id: 'reply-event', type: 'PUBLIC_REPLY_ADDED', actor: technician, occurredAt: '2026-12-15T12:00:00Z' },
      { id: 'note-event', type: 'INTERNAL_NOTE_ADDED', actor: technician, occurredAt: '2026-12-15T12:01:00Z' },
      { id: 'work-event', type: 'WORK_STARTED', actor: technician, occurredAt: '2026-12-15T11:00:00Z' },
    ] } })),
    http.post('*/api/v1/tickets/conversation-ticket/comments', async ({ request }) => {
      const payload = await request.json()
      state.submissions.push(payload)
      const comment = {
        id: `posted-${state.submissions.length}`, author: identity.user, body: payload.body,
        visibility: payload.visibility, createdAt: '2026-12-15T12:03:00Z',
      }
      state.comments.push(comment)
      state.ticket = { ...state.ticket, version: state.ticket.version + 1 }
      return HttpResponse.json({ data: { comment, ticket: state.ticket } }, { status: 201 })
    }),
  )
  return {
    ...renderWithProviders(<AppRoutes />, { route: `/${role === 'EMPLOYEE' ? 'employee' : 'technician'}/tickets/conversation-ticket` }),
    state, commentsResponse,
  }
}

describe('ticket chat conversation', () => {
  it('shows sender names, actual photos, initials, timestamps, and staff-note labels', async () => {
    renderConversation()
    const log = await screen.findByRole('log', { name: 'Ticket conversation' })
    await within(log).findByText('My laptop cannot connect.')
    const incoming = within(log).getByRole('article', { name: 'Alex Rivera' })
    expect(incoming.querySelector('img')).toHaveAttribute('src', requester.avatarUrl)
    const outgoing = within(log).getAllByRole('article', { name: 'Morgan Chen' })[0]
    expect(within(outgoing).getByText('You')).toBeInTheDocument()
    expect(outgoing.querySelector('img')).toHaveAttribute('src', technician.avatarUrl)
    fireEvent.error(outgoing.querySelector('img'))
    expect(within(outgoing).getByText('MC')).toBeInTheDocument()
    expect(within(within(log).getByRole('article', { name: 'Casey Grey' })).getByText('CG')).toBeInTheDocument()
    expect(incoming.querySelector('time')).toHaveAttribute('datetime', '2026-12-14T12:00:00.000Z')
    expect(within(log).getByText('Internal note · Staff only')).toBeInTheDocument()
    const history = screen.getByRole('heading', { name: 'Activity History' }).closest('.rounded-xl')
    expect(within(history).getByText(/WORK STARTED/)).toBeInTheDocument()
    expect(within(history).queryByText(/PUBLIC REPLY ADDED|INTERNAL NOTE ADDED/)).not.toBeInTheDocument()
  })

  it('sends public replies with Enter, keeps Shift+Enter for new lines, and refreshes the thread', async () => {
    const { user, state } = renderConversation('EMPLOYEE')
    const input = await screen.findByRole('textbox', { name: 'Message' })
    expect(screen.queryByRole('button', { name: 'Internal Note' })).not.toBeInTheDocument()
    const log = screen.getByRole('log', { name: 'Ticket conversation' })
    await within(log).findByText('My laptop cannot connect.')
    expect(within(log).queryByText('Check the private diagnostics.')).not.toBeInTheDocument()
    await user.type(input, 'First line')
    await user.keyboard('{Shift>}{Enter}{/Shift}Second line')
    expect(input).toHaveValue('First line\nSecond line')
    expect(state.submissions).toHaveLength(0)
    await user.keyboard('{Enter}')
    await waitFor(() => expect(log).toHaveTextContent('First line Second line'))
    expect(state.submissions).toEqual([{ expectedVersion: 7, body: 'First line\nSecond line', visibility: 'PUBLIC' }])
    expect(input).toHaveValue('')
    expect(screen.getByRole('button', { name: 'Send reply' })).toBeDisabled()
  })

  it('posts internal notes through the existing command and keeps their visibility explicit', async () => {
    const { user, state } = renderConversation()
    const internal = await screen.findByRole('button', { name: 'Internal Note' })
    await user.click(internal)
    expect(internal).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('Visible to authorized support staff')).toBeInTheDocument()
    await user.type(screen.getByRole('textbox', { name: 'Internal note' }), 'Reviewed the adapter diagnostics.')
    await user.click(screen.getByRole('button', { name: 'Add note' }))
    const log = screen.getByRole('log', { name: 'Ticket conversation' })
    const posted = await within(log).findByText('Reviewed the adapter diagnostics.')
    expect(within(posted.closest('article')).getByText('Internal note · Staff only')).toBeInTheDocument()
    expect(state.submissions).toEqual([{ expectedVersion: 7, body: 'Reviewed the adapter diagnostics.', visibility: 'INTERNAL' }])
  })

  it('preserves the draft and avoids displaying a sent message when submission fails', async () => {
    const { user, state } = renderConversation()
    server.use(http.post('*/api/v1/tickets/conversation-ticket/comments', () => HttpResponse.json({ error: {
      code: 'STALE_TICKET_VERSION', message: 'The ticket changed. Refresh and retry.',
    } }, { status: 409 })))
    const input = await screen.findByRole('textbox', { name: 'Message' })
    await user.type(input, 'Keep this draft')
    await user.click(screen.getByRole('button', { name: 'Send reply' }))
    expect(await screen.findByText('The ticket changed. Refresh and retry.')).toBeInTheDocument()
    expect(input).toHaveValue('Keep this draft')
    expect(within(screen.getByRole('log')).queryByText('Keep this draft')).not.toBeInTheDocument()
    expect(state.submissions).toHaveLength(0)
  })

  it('retries a failed conversation read without losing the composer', async () => {
    const { user, commentsResponse } = renderConversation()
    let unavailable = true
    server.use(http.get('*/api/v1/tickets/conversation-ticket/comments', () => unavailable
      ? HttpResponse.json({ error: { code: 'FORBIDDEN', message: 'Temporarily unavailable.' } }, { status: 403 })
      : commentsResponse()))
    const log = await screen.findByRole('log', { name: 'Ticket conversation' })
    expect(await within(log).findByRole('alert')).toHaveTextContent('Unable to load the conversation.')
    const input = screen.getByRole('textbox', { name: 'Message' })
    await user.type(input, 'Draft while waiting')
    unavailable = false
    await user.click(within(log).getByRole('button', { name: 'Retry' }))
    expect(await within(log).findByText('My laptop cannot connect.')).toBeInTheDocument()
    expect(input).toHaveValue('Draft while waiting')
  })
})
