import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { AppRoutes } from '../app/router.jsx'
import { authFixture } from '../test/fixtures/auth.js'
import { renderWithProviders } from '../test/renderWithProviders.jsx'
import { server } from '../test/server.js'

const employee = {
  id: 'employee-1', displayName: 'Alex Rivera', email: 'alex@example.test',
  departmentId: 'dept-ops', departmentName: 'Operations', role: 'EMPLOYEE',
  status: 'ACTIVE', phone: '09123456789', employeeNumber: 'EMP-001',
  grants: [], assignedAssetsCount: 1, openTicketsCount: 0,
}

function renderDirectory() {
  const identity = authFixture({ user: { role: 'ADMINISTRATOR' } })
  const state = { employee: { ...employee, createdAt: '2026-10-01T08:00:00Z', lastLoginAt: null } }
  server.use(
    http.get('*/api/v1/auth/me', () => HttpResponse.json({ data: identity })),
    http.get('*/api/v1/admin/access-grants/directory', () => HttpResponse.json({ data: {
      employees: [state.employee, {
        ...employee, id: identity.user.id, displayName: identity.user.displayName, role: 'ADMINISTRATOR',
      }],
      departments: [{ id: 'dept-ops', name: 'Operations' }, { id: 'dept-fin', name: 'Finance' }],
    } })),
    http.get('*/api/v1/admin/users/employee-1', () => HttpResponse.json({ data: {
      employee: state.employee, departments: [{ id: 'dept-ops', name: 'Operations' }, { id: 'dept-fin', name: 'Finance' }],
    } })),
  )
  return { ...renderWithProviders(<AppRoutes />, { route: '/admin/employees' }), state }
}

async function openAction(user, name, action) {
  await user.click(await screen.findByRole('button', { name: `Actions for ${name}` }, { timeout: 5000 }))
  await user.click(screen.getByRole('menuitem', { name: action }))
}

describe('administrator user management', () => {
  it('edits user information and refreshes the directory', async () => {
    const { user, state } = renderDirectory()
    let submitted
    server.use(http.patch('*/api/v1/admin/users/employee-1', async ({ request }) => {
      expect(request.headers.get('X-CSRF-Token')).toBe('synthetic-csrf-token')
      submitted = await request.json()
      state.employee = { ...state.employee, ...submitted, departmentName: 'Finance' }
      return HttpResponse.json({ data: { user: state.employee, sessionsRevoked: true } })
    }))
    await openAction(user, 'Alex Rivera', 'Edit Employee')
    const dialog = screen.getByRole('dialog', { name: 'Edit user' })
    const fullName = within(dialog).getByLabelText(/^Full name/)
    await user.clear(fullName)
    await user.type(fullName, 'Alex Santos')
    await user.selectOptions(within(dialog).getByLabelText(/^Department/), 'dept-fin')
    const phone = within(dialog).getByLabelText('Phone')
    await user.clear(phone)
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(submitted).toEqual({
      displayName: 'Alex Santos', email: 'alex@example.test', departmentId: 'dept-fin',
      employeeNumber: 'EMP-001', phone: '',
    })
    expect(await screen.findByRole('link', { name: 'Alex Santos' })).toBeInTheDocument()
  })

  it('validates password confirmation and keeps reset credentials out of the mutation cache', async () => {
    const { user, queryClient } = renderDirectory()
    let submitted
    server.use(http.post('*/api/v1/admin/users/employee-1/reset-password', async ({ request }) => {
      submitted = await request.json()
      return HttpResponse.json({ data: { userId: employee.id, mustChangePassword: true, sessionsRevoked: true } })
    }))
    await openAction(user, 'Alex Rivera', 'Reset Password')
    const dialog = screen.getByRole('dialog', { name: 'Reset password' })
    await user.type(within(dialog).getByLabelText(/^Temporary password/), 'Temporary-Password-1!')
    await user.type(within(dialog).getByLabelText(/^Confirm temporary password/), 'Different-Password-1!')
    await user.type(within(dialog).getByLabelText(/^Your administrator password/), 'Administrator-Password-1!')
    await user.click(within(dialog).getByRole('button', { name: 'Reset password', exact: true }))
    expect(await screen.findByText('Passwords do not match.')).toBeInTheDocument()
    expect(submitted).toBeUndefined()
    const confirmation = within(dialog).getByLabelText(/^Confirm temporary password/)
    await user.clear(confirmation)
    await user.type(confirmation, 'Temporary-Password-1!')
    await user.click(within(dialog).getByRole('button', { name: 'Reset password', exact: true }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(submitted).toEqual({ temporaryPassword: 'Temporary-Password-1!', administratorPassword: 'Administrator-Password-1!' })
    expect(JSON.stringify(queryClient.getMutationCache().getAll())).not.toContain('Temporary-Password-1!')
    expect(JSON.stringify(queryClient.getMutationCache().getAll())).not.toContain('Administrator-Password-1!')
  })

  it('shows server failures, clears the administrator password, and prevents self-reset', async () => {
    const { user } = renderDirectory()
    server.use(http.post('*/api/v1/admin/users/employee-1/reset-password', () => HttpResponse.json({
      error: { code: 'CURRENT_PASSWORD_INCORRECT', message: 'Your administrator password is incorrect.' },
    }, { status: 400 })))
    await openAction(user, 'Alex Rivera', 'Reset Password')
    const dialog = screen.getByRole('dialog', { name: 'Reset password' })
    await user.type(within(dialog).getByLabelText(/^Temporary password/), 'Temporary-Password-1!')
    await user.type(within(dialog).getByLabelText(/^Confirm temporary password/), 'Temporary-Password-1!')
    await user.type(within(dialog).getByLabelText(/^Your administrator password/), 'Incorrect-Password-1!')
    await user.click(within(dialog).getByRole('button', { name: 'Reset password', exact: true }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Your administrator password is incorrect.')
    expect(within(dialog).getByLabelText(/^Your administrator password/)).toHaveValue('')
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await openAction(user, 'Alex Rivera', 'Reset Password')
    expect(screen.getByLabelText(/^Temporary password/)).toHaveValue('')
  })

  it('dismisses menus with Escape and outside clicks without navigating, and restricts self-reset', async () => {
    const { user } = renderDirectory()
    const trigger = await screen.findByRole('button', { name: 'Actions for Alex Rivera' })
    await user.click(trigger)
    expect(screen.getByRole('menu')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
    await user.click(trigger)
    await user.click(screen.getByRole('heading', { name: 'Employees & Departments' }))
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    await user.click(trigger)
    fireEvent(window, new Event('resize'))
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Actions for Synthetic Requester' }))
    expect(screen.queryByRole('menuitem', { name: 'Reset Password' })).not.toBeInTheDocument()
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument()
  })

  it('opens the profile through the row while retaining a real link for modified clicks', async () => {
    const { user } = renderDirectory()
    const link = await screen.findByRole('link', { name: 'Alex Rivera' })
    expect(link).toHaveAttribute('href', '/admin/employees/employee-1')
    fireEvent.click(link, { ctrlKey: true })
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument()
    await user.click(within(link.closest('tr')).getByText('Operations'))
    expect(await screen.findByRole('heading', { name: 'Alex Rivera' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Overview' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText('Never signed in')).toBeInTheDocument()
  })
})
