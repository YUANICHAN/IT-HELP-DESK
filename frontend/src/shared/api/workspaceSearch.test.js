import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '../../test/server.js'
import { searchWorkspace } from './workspaceSearch.js'

function handlers() {
  const requests = []
  server.use(
    http.get('*/api/v1/tickets', ({ request }) => {
      requests.push(new URL(request.url))
      return HttpResponse.json({ data: { tickets: [{ id: 'ticket-1', reference: 'TKT-1', title: 'Laptop access' }] } })
    }),
    http.get('*/api/v1/assets', ({ request }) => {
      requests.push(new URL(request.url))
      return HttpResponse.json({ data: { assets: [{ id: 'asset-1', assetTag: 'AST-1', model: 'Laptop' }] } })
    }),
    http.get('*/api/v1/admin/access-grants/directory', ({ request }) => {
      requests.push(new URL(request.url))
      return HttpResponse.json({ data: { employees: [
        { id: 'employee-1', displayName: 'Alex Rivera', email: 'alex@example.test', departmentName: 'Operations' },
        { id: 'employee-2', displayName: 'Sam Smith', email: 'sam@example.test' },
      ] } })
    }),
  )
  return requests
}

describe('workspace search', () => {
  it('searches scoped tickets and assets for employees without querying the admin directory', async () => {
    const requests = handlers()
    const results = await searchWorkspace(' laptop ', { user: { role: 'EMPLOYEE' }, basePath: '/employee' })
    expect(requests).toHaveLength(2)
    expect(requests.every(url => url.searchParams.get('search') === 'laptop')).toBe(true)
    expect(results.map(row => row.to)).toEqual(['/employee/tickets/ticket-1', '/employee/assets/asset-1'])
  })

  it('includes matching employees for administrators and uses working admin record routes', async () => {
    handlers()
    const results = await searchWorkspace('alex', { user: { role: 'ADMINISTRATOR' }, basePath: '/admin' })
    expect(results.map(row => row.to)).toEqual(['/admin/tickets/ticket-1', '/admin/assets/asset-1', '/admin/employees/employee-1'])
  })

  it('does not return links to technician workspaces missing the required capability', async () => {
    const requests = handlers()
    expect(await searchWorkspace('laptop', { user: { role: 'TECHNICIAN' }, permissions: [], basePath: '/technician' })).toEqual([])
    expect(requests).toHaveLength(0)
    expect(await searchWorkspace('x', { user: { role: 'EMPLOYEE' }, basePath: '/employee' })).toEqual([])
    expect(requests).toHaveLength(0)
  })

  it('reports failed searches instead of pretending that no records exist', async () => {
    handlers()
    server.use(http.get('*/api/v1/tickets', () => HttpResponse.json({ error: { code: 'UNAVAILABLE', message: 'Unavailable' } }, { status: 503 })))
    await expect(searchWorkspace('laptop', { user: { role: 'EMPLOYEE' }, basePath: '/employee' })).rejects.toMatchObject({ status: 503 })
  })
})
