import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { AppRoutes } from '../app/router.jsx'
import { renderWithProviders } from '../test/renderWithProviders.jsx'
import { authFixture } from '../test/fixtures/auth.js'
import { server } from '../test/server.js'

const asset = {
  id: 'asset-1',
  assetTag: 'AST-001',
  manufacturer: 'Lenovo',
  model: 'ThinkPad T14',
  category: 'LAPTOP',
  serialNumber: 'SN-001',
  departmentId: 'department-1',
  status: 'ASSIGNED',
  condition: 'GOOD',
  version: 1,
  viewer: 'MANAGER',
}
const pagination = { page: 1, totalPages: 1, total: 1 }

function organizationGrant(capability) {
  return { id: `${capability}-grant`, capability, scope: { type: 'ORGANIZATION' } }
}

function mockInventory(identity, assets = [asset]) {
  server.use(
    http.get('*/api/v1/auth/me', () => HttpResponse.json({ data: identity })),
    http.get('*/api/v1/assets', () => HttpResponse.json({ data: { assets, pagination } })),
    http.get('*/api/v1/assets/summary', () => HttpResponse.json({ data: { summary: {
      totalActive: assets.length,
      available: 0,
      assigned: assets.length,
      underRepair: 0,
    } } })),
    http.get('*/api/v1/assets/directory', () => HttpResponse.json({ data: {
      users: [
        { id: 'current-user', displayName: 'Current Custodian', email: 'current@example.test', avatarUrl: '/uploads/avatars/current.webp' },
        { id: 'previous-user', displayName: 'Previous Custodian', email: 'previous@example.test' },
      ],
      departments: [{ id: 'department-1', name: 'Operations', code: 'OPS' }],
      locations: [],
    } })),
  )
}

describe('asset workspace navigation', () => {
  it('shows summary KPIs and applies their quick-filters', async () => {
    const identity = authFixture({ user: { role: 'ADMINISTRATOR' } })
    identity.permissions = [organizationGrant('asset_manage')]
    mockInventory(identity, [])
    let requestedStatus
    server.use(http.get('*/api/v1/assets', ({ request }) => {
      requestedStatus = new URL(request.url).searchParams.get('status')
      return HttpResponse.json({ data: { assets: [], pagination } })
    }))
    const { user } = renderWithProviders(<AppRoutes />, { route: '/technician/assets' })

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Total Active/ })).toHaveTextContent('0')
    })
    await user.click(screen.getByRole('button', { name: /In Stock/ }))
    await waitFor(() => expect(requestedStatus).toBe('AVAILABLE'))
  })

  it('keeps administrator tag, model, and back links in the technician workspace and resolves active custody', async () => {
    const identity = authFixture({ user: { role: 'ADMINISTRATOR' } })
    identity.permissions = [organizationGrant('asset_manage')]
    const currentCustody = { id: 'assignment-2', custodianId: 'current-user', returnedAt: null }
    mockInventory(identity, [{ ...asset, currentCustody }])
    server.use(
      http.get('*/api/v1/assets/asset-1', () => HttpResponse.json({ data: { asset: { ...asset, currentCustody } } })),
      http.get('*/api/v1/assets/asset-1/custody', () => HttpResponse.json({ data: { custody: [
        { id: 'assignment-1', custodianId: 'previous-user', assignedAt: '2026-12-01T01:00:00Z', returnedAt: '2026-12-02T01:00:00Z' },
        { ...currentCustody, assignedAt: '2026-12-03T01:00:00Z' },
      ] } })),
      http.get('*/api/v1/assets/asset-1/events', () => HttpResponse.json({ data: { events: [] } })),
      http.get('*/api/v1/assets/asset-1/tickets', () => HttpResponse.json({ data: { tickets: [] } })),
    )
    const { user } = renderWithProviders(<AppRoutes />, { route: '/technician/assets' })

    await screen.findByRole('heading', { name: 'IT Asset Inventory' })
    expect(screen.getByRole('button', { name: 'Register Asset' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Assigned To' })).toBeInTheDocument()
    const custodianCell = await screen.findByRole('cell', { name: 'Current Custodian' })
    expect(custodianCell.querySelector('img')).toHaveAttribute('src', '/uploads/avatars/current.webp')
    fireEvent.error(custodianCell.querySelector('img'))
    expect(within(custodianCell).getByText('CC')).toBeInTheDocument()
    expect(custodianCell.querySelector('img')).toBeNull()
    expect(screen.queryByRole('cell', { name: 'Previous Custodian' })).not.toBeInTheDocument()

    const tagLink = screen.getByRole('link', { name: 'AST-001' })
    const modelLink = screen.getByRole('link', { name: 'Lenovo ThinkPad T14' })
    expect(tagLink).toHaveAttribute('href', '/technician/assets/asset-1')
    expect(modelLink).toHaveAttribute('href', '/technician/assets/asset-1')
    await user.click(tagLink)
    await screen.findByRole('heading', { name: 'Lenovo ThinkPad T14' })
    const currentCustodianSection = screen.getByText('Current Custodian', { selector: '.font-medium.mb-1' }).parentElement
    await within(currentCustodianSection).findByText('current@example.test')
    expect(currentCustodianSection.querySelector('img')).toHaveAttribute('src', '/uploads/avatars/current.webp')
    const history = screen.getByRole('heading', { name: /Custody & Assignment History/ }).closest('.rounded-xl')
    await within(history).findByText('Previous Custodian (previous@example.test)')
    expect(within(history).getByText('PC')).toBeInTheDocument()
    expect(history.querySelector('img')).toHaveAttribute('src', '/uploads/avatars/current.webp')
    const backLink = screen.getByRole('link', { name: 'Back to inventory' })
    expect(backLink).toHaveAttribute('href', '/technician/assets')
    await user.click(backLink)
    await screen.findByRole('heading', { name: 'IT Asset Inventory' })
    await user.click(screen.getByRole('link', { name: 'Lenovo ThinkPad T14' }))
    expect(await screen.findByRole('heading', { name: 'Lenovo ThinkPad T14' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'System Governance & Health Overview' })).not.toBeInTheDocument()
  })

  it('shows registration to an administrator viewing assets without an asset management grant', async () => {
    const identity = authFixture({ user: { role: 'ADMINISTRATOR' } })
    identity.permissions = [organizationGrant('support')]
    mockInventory(identity, [])
    const { user } = renderWithProviders(<AppRoutes />, { route: '/technician/assets' })

    const register = await screen.findByRole('button', { name: 'Register Asset' })
    await user.click(register)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(await screen.findByRole('option', { name: 'Operations (OPS)' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save Asset' })).toBeEnabled()
  })

  it('allows registration for an asset management grant in another department', async () => {
    const identity = authFixture({ user: { role: 'TECHNICIAN', departmentId: 'department-1' } })
    identity.permissions = [
      organizationGrant('support'),
      { id: 'asset-management-other', capability: 'asset_manage', scope: { type: 'DEPARTMENT', departmentId: 'department-2' } },
    ]
    mockInventory(identity, [])
    renderWithProviders(<AppRoutes />, { route: '/technician/assets' })

    expect(await screen.findByRole('button', { name: 'Register Asset' })).toBeInTheDocument()
  })

  it.each(['TECHNICIAN', 'ADMINISTRATOR'])('renders scoped list custody for %s without requesting individual asset details', async (role) => {
    const identity = authFixture({ user: { role } })
    identity.permissions = [organizationGrant('support')]
    let detailRequested = false
    const rows = [
      { ...asset, viewer: 'SCOPED', currentCustody: {
        custodianId: 'current-user', custodianName: 'Provided Custodian',
        custodianAvatarUrl: '/uploads/avatars/provided.webp', custodianEmail: 'provided@example.test',
      } },
      { ...asset, id: 'asset-2', assetTag: 'AST-002', viewer: 'SCOPED', currentCustody: {
        custodianId: 'no-photo-user', custodianName: 'No Photo Custodian', custodianAvatarUrl: null,
      } },
      { ...asset, id: 'asset-3', assetTag: 'AST-003', status: 'AVAILABLE', viewer: 'SCOPED' },
    ]
    mockInventory(identity, rows)
    server.use(http.get('*/api/v1/assets/:assetId', ({ params }) => {
      if (params.assetId === 'directory') return
      if (params.assetId === 'summary') {
        return HttpResponse.json({ data: { summary: {
          totalActive: 3,
          available: 1,
          assigned: 1,
          underRepair: 1,
        } } })
      }
      detailRequested = true
      return new HttpResponse(null, { status: 404 })
    }))
    renderWithProviders(<AppRoutes />, { route: '/technician/assets' })

    const custodianCell = await screen.findByRole('cell', { name: 'Provided Custodian' })
    expect(custodianCell.querySelector('img')).toHaveAttribute('src', '/uploads/avatars/provided.webp')
    const noPhoto = screen.getByRole('cell', { name: 'No Photo Custodian' })
    expect(within(noPhoto).getByText('NP')).toBeInTheDocument()
    expect(noPhoto.querySelector('img')).toBeNull()
    expect(screen.queryByRole('cell', { name: 'Restricted' })).not.toBeInTheDocument()
    expect(screen.getByRole('cell', { name: 'Unassigned' })).toBeInTheDocument()
    if (role === 'TECHNICIAN') expect(screen.queryByRole('button', { name: 'Register Asset' })).not.toBeInTheDocument()
    expect(detailRequested).toBe(false)
  })

  it('preserves the technician inventory link on an unavailable asset detail', async () => {
    const identity = authFixture({ user: { role: 'ADMINISTRATOR' } })
    identity.permissions = [organizationGrant('support')]
    mockInventory(identity, [])
    server.use(http.get('*/api/v1/assets/missing-asset', () => HttpResponse.json({ error: {
      code: 'ASSET_NOT_FOUND', message: 'Asset not found.',
    } }, { status: 404 })))
    const { user } = renderWithProviders(<AppRoutes />, { route: '/technician/assets/missing-asset' })

    const backLink = await screen.findByRole('link', { name: 'Back to inventory' })
    expect(backLink).toHaveAttribute('href', '/technician/assets')
    await user.click(backLink)
    expect(await screen.findByRole('heading', { name: 'IT Asset Inventory' })).toBeInTheDocument()
    expect(within(screen.getByRole('table')).getByRole('columnheader', { name: 'Assigned To' })).toBeInTheDocument()
  })

  it('renders scoped detail custody from the response without requiring the user directory', async () => {
    const identity = authFixture({ user: { role: 'TECHNICIAN' } })
    identity.permissions = [organizationGrant('support')]
    const currentCustody = {
      custodianId: 'response-user', custodianName: 'Response Custodian',
      custodianAvatarUrl: '/uploads/avatars/response.webp', custodianEmail: 'response@example.test',
    }
    mockInventory(identity)
    server.use(
      http.get('*/api/v1/assets/asset-1', () => HttpResponse.json({ data: {
        asset: { ...asset, viewer: 'SCOPED', currentCustody },
      } })),
      http.get('*/api/v1/assets/asset-1/tickets', () => HttpResponse.json({ data: { tickets: [] } })),
    )
    renderWithProviders(<AppRoutes />, { route: '/technician/assets/asset-1' })

    await screen.findByRole('heading', { name: 'Lenovo ThinkPad T14' })
    const current = screen.getByText('Current Custodian', { selector: '.font-medium.mb-1' }).parentElement
    expect(within(current).getByText('Response Custodian')).toBeInTheDocument()
    expect(within(current).getByText('response@example.test')).toBeInTheDocument()
    expect(current.querySelector('img')).toHaveAttribute('src', '/uploads/avatars/response.webp')
    expect(screen.queryByRole('heading', { name: /Custody & Assignment History/ })).not.toBeInTheDocument()
  })

  it('uses embedded custodian photos in detail and history when the directory has no matching user', async () => {
    const identity = authFixture({ user: { role: 'ADMINISTRATOR' } })
    identity.permissions = [organizationGrant('asset_manage')]
    const custody = {
      id: 'embedded-assignment', custodianId: 'archived-user', assignedAt: '2026-12-01T01:00:00Z',
      custodian: { id: 'archived-user', displayName: 'Archived User', profilePictureUrl: '/uploads/avatars/archived.webp' },
    }
    mockInventory(identity)
    server.use(
      http.get('*/api/v1/assets/asset-1', () => HttpResponse.json({ data: { asset: { ...asset, currentCustody: custody } } })),
      http.get('*/api/v1/assets/asset-1/custody', () => HttpResponse.json({ data: { custody: [custody] } })),
      http.get('*/api/v1/assets/asset-1/events', () => HttpResponse.json({ data: { events: [] } })),
      http.get('*/api/v1/assets/asset-1/tickets', () => HttpResponse.json({ data: { tickets: [] } })),
    )
    renderWithProviders(<AppRoutes />, { route: '/technician/assets/asset-1' })

    await screen.findByRole('heading', { name: 'Lenovo ThinkPad T14' })
    const current = screen.getByText('Current Custodian', { selector: '.font-medium.mb-1' }).parentElement
    expect(within(current).getByText('Archived User')).toBeInTheDocument()
    expect(current.querySelector('img')).toHaveAttribute('src', '/uploads/avatars/archived.webp')
    const history = screen.getByRole('heading', { name: /Custody & Assignment History/ }).closest('.rounded-xl')
    await within(history).findByText('Archived User')
    expect(history.querySelector('img')).toHaveAttribute('src', '/uploads/avatars/archived.webp')
  })
})
