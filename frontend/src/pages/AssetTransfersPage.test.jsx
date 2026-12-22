import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { AppRoutes } from '../app/router.jsx'
import { authFixture } from '../test/fixtures/auth.js'
import { renderWithProviders } from '../test/renderWithProviders.jsx'
import { server } from '../test/server.js'

const assets = [
  {
    id: 'asset-it',
    assetTag: 'AST-IT',
    category: 'LAPTOP',
    model: 'ThinkPad',
    departmentId: 'dept-it',
    status: 'AVAILABLE',
    condition: 'GOOD',
    version: 3,
  },
  {
    id: 'asset-hr',
    assetTag: 'AST-HR',
    category: 'DESKTOP',
    departmentId: 'dept-hr',
    status: 'AVAILABLE',
    condition: 'FAIR',
    version: 2,
  },
]

const directory = {
  users: [
    { id: 'employee-it', displayName: 'IT Employee', email: 'employee@example.test', role: 'EMPLOYEE', departmentId: 'dept-it' },
    { id: 'technician-hr', displayName: 'HR Technician', email: 'technician@example.test', role: 'TECHNICIAN', departmentId: 'dept-hr' },
    { id: 'admin-central', displayName: 'Central Admin', email: 'admin@example.test', role: 'ADMINISTRATOR', departmentId: 'dept-central' },
  ],
  departments: [
    { id: 'dept-it', name: 'Information Technology', code: 'IT' },
    { id: 'dept-hr', name: 'Human Resources', code: 'HR' },
    { id: 'dept-central', name: 'Central Services', code: 'CENTRAL' },
  ],
  locations: [
    { id: 'location-it', name: 'IT Office', code: 'IT1', departmentId: 'dept-it' },
    { id: 'location-hr', name: 'HR Office', code: 'HR1', departmentId: 'dept-hr' },
    { id: 'location-central', name: 'Central Office', code: 'C1', departmentId: 'dept-central' },
  ],
}

describe('asset transfer assignment', () => {
  it('supports organization-wide recipients, department defaults, retained selections, and null locations', async () => {
    const identity = authFixture({ user: { role: 'TECHNICIAN', departmentId: 'dept-it' } })
    identity.permissions = [{
      id: 'asset-manage',
      capability: 'asset_manage',
      scope: { type: 'ORGANIZATION' },
    }]
    let assignmentPayload
    server.use(
      http.get('*/api/v1/auth/me', () => HttpResponse.json({ data: identity })),
      http.get('*/api/v1/approvals', () => HttpResponse.json({ data: { approvals: [], pagination: {} } })),
      http.get('*/api/v1/assets', () => HttpResponse.json({ data: {
        assets,
        pagination: { page: 1, totalPages: 1, total: assets.length },
      } })),
      http.get('*/api/v1/assets/directory', () => HttpResponse.json({ data: directory })),
      http.post('*/api/v1/assets/:assetId/assign', async ({ request, params }) => {
        assignmentPayload = await request.json()
        return HttpResponse.json({ data: { asset: {
          ...assets.find((asset) => asset.id === params.assetId),
          status: 'ASSIGNED',
          version: 4,
        } } })
      }),
    )
    const { user, queryClient } = renderWithProviders(
      <AppRoutes />,
      { route: '/technician/asset-transfers' },
    )
    queryClient.setQueryData(['assets', 'summary'], { available: 2 })

    await user.click(await screen.findByRole('button', { name: 'Assign / Transfer Asset' }))
    const dialog = screen.getByRole('dialog')
    const [assetSelect, departmentSelect, custodianSelect, locationSelect] =
      within(dialog).getAllByRole('combobox')

    expect(departmentSelect).toHaveValue('')
    expect(within(assetSelect).getByRole('option', { name: /AST-IT.*· IT/ })).toBeInTheDocument()
    expect(within(custodianSelect).getByRole('option', {
      name: /HR Technician \(technician@example\.test\) — HR · TECHNICIAN/,
    })).toBeInTheDocument()
    expect(within(locationSelect).getByRole('option', { name: /HR Office \(HR1\) — HR/ }))
      .toBeInTheDocument()

    await user.selectOptions(custodianSelect, 'technician-hr')
    expect(locationSelect).toHaveValue('location-hr')
    await user.selectOptions(departmentSelect, 'dept-hr')
    expect(custodianSelect).toHaveValue('technician-hr')
    expect(locationSelect).toHaveValue('location-hr')
    await user.selectOptions(departmentSelect, '')

    await user.selectOptions(assetSelect, 'asset-hr')
    expect(custodianSelect).toHaveValue('technician-hr')
    expect(locationSelect).toHaveValue('location-hr')

    fireEvent.change(within(dialog).getByPlaceholderText('Filter'), { target: { value: 'AST' } })
    expect(custodianSelect).toHaveValue('technician-hr')
    expect(locationSelect).toHaveValue('location-hr')

    await user.selectOptions(departmentSelect, 'dept-it')
    expect(custodianSelect).toHaveValue('')
    expect(locationSelect).toHaveValue('')
    await user.selectOptions(departmentSelect, 'dept-central')
    await user.selectOptions(custodianSelect, 'admin-central')
    expect(locationSelect).toHaveValue('location-central')
    await user.selectOptions(departmentSelect, '')
    expect(custodianSelect).toHaveValue('admin-central')

    await user.selectOptions(locationSelect, 'location-it')
    expect(locationSelect).toHaveValue('location-it')
    await user.selectOptions(locationSelect, '')
    await user.click(within(dialog).getByRole('button', { name: 'Assign Custody' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(assignmentPayload).toEqual({
      expectedVersion: 3,
      custodianId: 'admin-central',
      locationId: null,
    })
    expect(queryClient.getQueryState(['assets', 'summary']).isInvalidated).toBe(true)
  })
})
