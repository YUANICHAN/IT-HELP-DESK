import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { AppRoutes } from '../app/router.jsx'
import { assetKeys } from '../shared/api/queryKeys.js'
import { authFixture } from '../test/fixtures/auth.js'
import { renderWithProviders } from '../test/renderWithProviders.jsx'
import { server } from '../test/server.js'

const availableAsset = {
  id: 'asset-assign-1', assetTag: 'AST-ASSIGN', category: 'LAPTOP', manufacturer: 'Lenovo',
  model: 'ThinkPad T14', departmentId: 'dept-1', viewer: 'MANAGER',
  status: 'AVAILABLE', condition: 'GOOD', version: 7,
}
const directory = {
  users: [
    { id: 'employee-1', displayName: 'Eligible Employee', email: 'eligible@example.test', role: 'EMPLOYEE', departmentId: 'dept-1', avatarUrl: '/uploads/avatars/eligible.webp' },
    { id: 'employee-2', displayName: 'Another Employee', email: 'another@example.test', role: 'EMPLOYEE', departmentId: 'dept-1' },
    { id: 'inactive', displayName: 'Inactive Employee', email: 'inactive@example.test', role: 'EMPLOYEE', departmentId: 'dept-1', accountStatus: 'INACTIVE' },
    { id: 'other-dept', displayName: 'Other Department', email: 'other@example.test', role: 'EMPLOYEE', departmentId: 'dept-2' },
    { id: 'technician', displayName: 'Technician User', email: 'tech@example.test', role: 'TECHNICIAN', departmentId: 'dept-1' },
    { id: 'admin', displayName: 'Administrator User', email: 'admin@example.test', role: 'ADMINISTRATOR', departmentId: 'dept-1' },
  ],
  departments: [{ id: 'dept-1', name: 'Operations', code: 'OPS' }],
  locations: [
    { id: 'location-1', name: 'Operations Floor', code: 'OPS1', departmentId: 'dept-1' },
    { id: 'location-2', name: 'Finance Floor', code: 'FIN1', departmentId: 'dept-2' },
  ],
}

function renderAsset({ asset = {}, users = directory.users, permission = 'asset_manage', beforeAssign = async () => {} } = {}) {
  const identity = authFixture({ user: { role: 'TECHNICIAN', departmentId: 'dept-1' } })
  identity.permissions = [{ id: 'grant-1', capability: permission, scope: { type: 'DEPARTMENT', departmentId: 'dept-1' } }]
  const state = { asset: { ...availableAsset, ...asset }, assignments: [] }
  server.use(
    http.get('*/api/v1/auth/me', () => HttpResponse.json({ data: identity })),
    http.get('*/api/v1/assets/directory', () => HttpResponse.json({ data: { ...directory, users } })),
    http.get('*/api/v1/assets/asset-assign-1', () => HttpResponse.json({ data: { asset: state.asset } })),
    http.get('*/api/v1/assets/asset-assign-1/custody', () => HttpResponse.json({ data: {
      custody: state.asset.currentCustody ? [state.asset.currentCustody] : [],
    } })),
    http.get('*/api/v1/assets/asset-assign-1/events', () => HttpResponse.json({ data: {
      events: state.assignments.length ? [{ id: 'assigned-event', type: 'ASSIGNED', occurredAt: '2026-12-15T01:00:00Z' }] : [],
    } })),
    http.get('*/api/v1/assets/asset-assign-1/tickets', () => HttpResponse.json({ data: { tickets: [] } })),
    http.post('*/api/v1/assets/asset-assign-1/assign', async ({ request }) => {
      const payload = await request.json()
      state.assignments.push(payload)
      await beforeAssign()
      const recipient = users.find((person) => person.id === payload.custodianId)
      state.asset = {
        ...state.asset, status: 'ASSIGNED', version: state.asset.version + 1,
        currentCustody: {
          id: 'custody-1', custodianId: recipient.id, custodianName: recipient.displayName,
          custodianEmail: recipient.email, custodianAvatarUrl: recipient.avatarUrl,
          assignedAt: '2026-12-15T01:00:00Z', returnedAt: null,
          department: { id: 'dept-1', name: 'Operations' },
        },
      }
      return HttpResponse.json({ data: { asset: state.asset } })
    }),
  )
  return {
    ...renderWithProviders(<AppRoutes />, { route: '/technician/assets/asset-assign-1' }),
    state,
  }
}

async function openAssignment(user) {
  await user.click(await screen.findByRole('button', { name: 'Assign Asset' }))
  const dialog = screen.getByRole('dialog')
  await within(dialog).findByRole('radio', { name: 'Eligible Employee eligible@example.test' })
  return dialog
}

describe('direct asset assignment', () => {
  it.each([
    ['GOOD', 'location-1'],
    ['FAIR', ''],
  ])('assigns a %s asset and refreshes its detail, inventory, custody, and events', async (condition, locationId) => {
    const { user, queryClient, state } = renderAsset({ asset: { condition } })
    const dialog = await openAssignment(user)
    expect(within(dialog).getByText('AST-ASSIGN')).toBeInTheDocument()
    const recipients = within(dialog).getAllByRole('radio')
    expect(recipients).toHaveLength(2)
    expect(within(dialog).queryByText('Other Department')).not.toBeInTheDocument()
    expect(within(dialog).queryByText('Inactive Employee')).not.toBeInTheDocument()
    const recipient = recipients[0]
    expect(recipient.closest('label').querySelector('img')).toHaveAttribute('src', '/uploads/avatars/eligible.webp')
    expect(within(recipients[1].closest('label')).getByText('AE')).toBeInTheDocument()
    const submit = within(dialog).getByRole('button', { name: 'Assign Asset' })
    expect(submit).toBeDisabled()
    await user.click(recipient)
    const location = within(dialog).getByRole('combobox', { name: 'Assigned location (optional)' })
    expect(within(location).getAllByRole('option').map((option) => option.value)).toEqual(['', 'location-1'])
    if (locationId) await user.selectOptions(location, locationId)
    const inventoryKey = assetKeys.list({ page: 1 })
    queryClient.setQueryData(inventoryKey, { assets: [availableAsset] })
    await user.click(submit)

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(state.assignments).toEqual([{
      expectedVersion: 7, custodianId: 'employee-1', ...(locationId ? { locationId } : {}),
    }])
    expect(queryClient.getQueryData(assetKeys.detail(availableAsset.id))).toMatchObject({ status: 'ASSIGNED', version: 8 })
    expect(queryClient.getQueryState(inventoryKey).isInvalidated).toBe(true)
    expect(await screen.findByText('Active Custodian')).toBeInTheDocument()
    const events = screen.getByRole('heading', { name: /Lifecycle & Maintenance Events/ }).closest('.rounded-xl')
    expect(await within(events).findByText('ASSIGNED')).toBeInTheDocument()
    expect(await screen.findByText('Asset AST-ASSIGN assigned to custodian.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Assign Asset' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Return to Stock' })).toBeInTheDocument()
    const current = screen.getByText('Current Custodian', { selector: '.font-medium.mb-1' }).parentElement
    expect(within(current).getByText('Eligible Employee')).toBeInTheDocument()
    expect(current.querySelector('img')).toHaveAttribute('src', '/uploads/avatars/eligible.webp')
  })

  it.each([
    [{ condition: 'DAMAGED' }, 'asset_manage'],
    [{ status: 'ASSIGNED' }, 'asset_manage'],
    [{ viewer: 'SCOPED' }, 'support'],
    [{}, 'support'],
  ])('hides assignment when the asset or current permissions are ineligible (%j, %s)', async (asset, permission) => {
    renderAsset({ asset, permission })
    await screen.findByRole('heading', { name: 'Lenovo ThinkPad T14' })
    expect(screen.queryByRole('button', { name: 'Assign Asset' })).not.toBeInTheDocument()
  })

  it('keeps the modal and selection after a rejected command and resets them when reopened', async () => {
    const { user, queryClient } = renderAsset()
    server.use(http.post('*/api/v1/assets/asset-assign-1/assign', () => HttpResponse.json({ error: {
      code: 'STALE_ASSET_VERSION', message: 'Asset changed. Refresh and retry.',
    } }, { status: 409 })))
    let dialog = await openAssignment(user)
    await user.click(within(dialog).getByRole('radio', { name: 'Eligible Employee eligible@example.test' }))
    await user.click(within(dialog).getByRole('button', { name: 'Assign Asset' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Asset changed. Refresh and retry.')
    expect(within(dialog).getByRole('radio', { name: 'Eligible Employee eligible@example.test' })).toBeChecked()
    expect(queryClient.getQueryData(assetKeys.detail(availableAsset.id)).status).toBe('AVAILABLE')
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    dialog = await openAssignment(user)
    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Assign Asset' })).toBeDisabled()
    expect(within(dialog).getAllByRole('radio').every((radio) => !radio.checked)).toBe(true)
  })

  it('shows an empty recipient state and prevents submission when no employees are eligible', async () => {
    const { user, state } = renderAsset({ users: directory.users.filter((person) => person.departmentId === 'dept-2') })
    await user.click(await screen.findByRole('button', { name: 'Assign Asset' }))
    const dialog = screen.getByRole('dialog')
    expect(await within(dialog).findByText('No active employees in this department.')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Assign Asset' })).toBeDisabled()
    expect(state.assignments).toHaveLength(0)
  })

  it('blocks duplicate submission and closing while assignment is pending', async () => {
    let release
    const pending = new Promise((resolve) => { release = resolve })
    const { user, state } = renderAsset({ beforeAssign: () => pending })
    const dialog = await openAssignment(user)
    await user.click(within(dialog).getByRole('radio', { name: 'Eligible Employee eligible@example.test' }))
    await user.click(within(dialog).getByRole('button', { name: 'Assign Asset' }))
    try {
      expect(await within(dialog).findByRole('button', { name: 'Assigning…' })).toBeDisabled()
      expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeDisabled()
      expect(within(dialog).getByRole('radio', { name: 'Eligible Employee eligible@example.test' })).toBeDisabled()
      await user.keyboard('{Escape}')
      expect(screen.getByRole('dialog')).toBeInTheDocument()
      await waitFor(() => expect(state.assignments).toHaveLength(1))
    } finally {
      release()
    }
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(state.assignments).toHaveLength(1)
  })
})
