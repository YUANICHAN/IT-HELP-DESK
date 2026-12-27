import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from '../features/auth/AuthContext.js'
import { renderWithProviders } from '../test/renderWithProviders.jsx'
import { server } from '../test/server.js'
import TicketsListPage from './TicketsListPage.jsx'

const rows = [
  ['before', '2026-12-26T15:59:59.999Z'], ['midnight', '2026-12-26T16:00:00.000Z'],
  ['end', '2026-12-27T15:59:59.999Z'], ['after', '2026-12-27T16:00:00.000Z'],
].map(([id, submittedAt]) => ({ id, reference: `TKT-${id}`, title: `Incident ${id}`, submittedAt,
  updatedAt: '2026-12-29T01:00:00.000Z', type: 'INCIDENT', status: 'NEW', priority: 'P2' }))

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-27T04:00:00.000Z'))
})
afterEach(() => vi.useRealTimers())

function renderTickets({ role = 'EMPLOYEE', queue = false } = {}) {
  const requests = []
  const endpoint = queue ? '/queue' : '/tickets'
  server.use(http.get(`*/api/v1${endpoint}`, ({ request }) => {
    const query = new URL(request.url).searchParams
    requests.push(query)
    const tickets = rows.filter(row => (!query.has('from') || row.submittedAt >= query.get('from')) &&
      (!query.has('to') || row.submittedAt <= query.get('to')))
    return HttpResponse.json({ data: { tickets, pagination: {
      page: Number(query.get('page')), totalPages: query.has('from') ? 1 : 2, total: query.has('from') ? tickets.length : 30,
    } } })
  }))
  const rendered = renderWithProviders(
    <AuthContext.Provider value={{ user: { id: 'user-1', role } }}>
      <TicketsListPage onlyAssignedToMe={queue} />
    </AuthContext.Provider>,
    { route: role === 'EMPLOYEE' ? '/employee/tickets' : '/technician/tickets' },
  )
  return { ...rendered, requests }
}

describe('ticket date filters', () => {
  it.each([{ role: 'EMPLOYEE' }, { role: 'TECHNICIAN' }, { role: 'TECHNICIAN', queue: true }])(
    'defaults to All Dates and filters the full API result by Manila Today ($role, queue=$queue)', async options => {
      const { user, requests } = renderTickets(options)
      await screen.findByRole('link', { name: 'TKT-before' })
      expect(screen.getByRole('combobox', { name: 'Created date filter' })).toHaveValue('ALL')
      expect(requests.at(-1).has('from')).toBe(false)
      expect(screen.getByRole('columnheader', { name: 'Created', exact: true })).toBeInTheDocument()
      const row = screen.getByRole('link', { name: 'TKT-midnight' }).closest('tr')
      const timestamps = row.querySelectorAll('time')
      expect(timestamps[0]).toHaveAttribute('datetime', '2026-12-26T16:00:00.000Z')
      expect(timestamps[0]).toHaveAttribute('title', expect.stringContaining('Asia/Manila'))
      expect(timestamps[1]).toHaveAttribute('datetime', '2026-12-29T01:00:00.000Z')

      await user.click(screen.getByRole('button', { name: 'Next' }))
      await waitFor(() => expect(requests.at(-1).get('page')).toBe('2'))
      await user.selectOptions(screen.getByRole('combobox', { name: 'Created date filter' }), 'TODAY')
      await waitFor(() => expect(screen.queryByRole('link', { name: 'TKT-before' })).not.toBeInTheDocument())
      expect(await screen.findByRole('link', { name: 'TKT-midnight' })).toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'TKT-end' })).toBeInTheDocument()
      expect(screen.queryByRole('link', { name: 'TKT-after' })).not.toBeInTheDocument()
      expect(requests.at(-1).get('from')).toBe('2026-12-26T16:00:00.000Z')
      expect(requests.at(-1).get('to')).toBe('2026-12-27T15:59:59.999Z')
      expect(requests.at(-1).get('page')).toBe('1')

      await user.selectOptions(screen.getByRole('combobox', { name: 'Created date filter' }), 'ALL')
      expect(await screen.findByRole('link', { name: 'TKT-before' })).toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'TKT-after' })).toBeInTheDocument()
    },
  )

  it('combines an inclusive custom range with the existing filters and resets them together', async () => {
    const { user, requests } = renderTickets()
    await screen.findByRole('link', { name: 'TKT-before' })
    await user.selectOptions(screen.getByRole('combobox', { name: 'Ticket status' }), 'NEW')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Ticket type' }), 'INCIDENT')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Created date filter' }), 'RANGE')
    fireEvent.change(screen.getByLabelText('Created from date'), { target: { value: '2026-12-25' } })
    fireEvent.change(screen.getByLabelText('Created to date'), { target: { value: '2026-12-26' } })
    await waitFor(() => expect(requests.at(-1).get('to')).toBe('2026-12-26T15:59:59.999Z'))
    expect(requests.at(-1).get('from')).toBe('2026-12-24T16:00:00.000Z')
    expect(requests.at(-1).get('status')).toBe('NEW')
    expect(requests.at(-1).get('type')).toBe('INCIDENT')
    expect(await screen.findByRole('link', { name: 'TKT-before' })).toBeInTheDocument()

    const count = requests.length
    fireEvent.change(screen.getByLabelText('Created from date'), { target: { value: '2026-12-28' } })
    expect(screen.getByRole('alert')).toHaveTextContent('start date must be on or before')
    expect(screen.queryByRole('link', { name: 'TKT-before' })).not.toBeInTheDocument()
    expect(requests).toHaveLength(count)
    await user.click(screen.getByRole('button', { name: 'Reset Filters' }))
    expect(screen.getByRole('combobox', { name: 'Created date filter' })).toHaveValue('ALL')
    expect(screen.queryByLabelText('Created from date')).not.toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Ticket status' })).toHaveValue('')
    expect(await screen.findByRole('link', { name: 'TKT-after' })).toBeInTheDocument()
  })

  it('does not query or show stale results while a custom range is incomplete', async () => {
    const { user, requests } = renderTickets()
    await screen.findByRole('link', { name: 'TKT-before' })
    await user.selectOptions(screen.getByRole('combobox', { name: 'Created date filter' }), 'RANGE')
    await screen.findByRole('link', { name: 'TKT-midnight' })
    const count = requests.length
    fireEvent.change(screen.getByLabelText('Created to date'), { target: { value: '' } })
    expect(screen.getByRole('alert')).toHaveTextContent('Choose both')
    expect(screen.queryByRole('link', { name: 'TKT-midnight' })).not.toBeInTheDocument()
    expect(requests).toHaveLength(count)
  })

  it('refreshes Today after Manila midnight when the tab regains focus', async () => {
    const { user, requests } = renderTickets()
    await screen.findByRole('link', { name: 'TKT-before' })
    await user.selectOptions(screen.getByRole('combobox', { name: 'Created date filter' }), 'TODAY')
    await screen.findByRole('link', { name: 'TKT-midnight' })
    act(() => {
      vi.setSystemTime(new Date('2026-12-27T16:00:00.000Z'))
      window.dispatchEvent(new Event('focus'))
    })
    expect(await screen.findByRole('link', { name: 'TKT-after' })).toBeInTheDocument()
    await waitFor(() => expect(requests.at(-1).get('from')).toBe('2026-12-27T16:00:00.000Z'))
    expect(requests.at(-1).get('to')).toBe('2026-12-28T15:59:59.999Z')
    expect(within(screen.getByRole('table')).queryByRole('link', { name: 'TKT-midnight' })).not.toBeInTheDocument()
  })
})
