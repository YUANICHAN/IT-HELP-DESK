import { describe, expect, it } from 'vitest'
import {
  getVisibleNavigationGroups,
  ROLES,
} from './navigation.js'

function visibleLabels(role) {
  return getVisibleNavigationGroups(role, [])
    .flatMap((group) => group.items.map((item) => item.label))
}

describe('role navigation', () => {
  it('limits administrators to governance and account links', () => {
    expect(visibleLabels(ROLES.ADMIN)).toEqual([
      'Overview',
      'Employees & Departments',
      'Audit & Activity Logs',
      'Notifications',
      'Settings',
    ])
  })

  it('keeps only shared navigation links for technicians without grants', () => {
    const labels = visibleLabels(ROLES.TECHNICIAN)

    expect(labels).not.toContain('Employees & Departments')
    expect(labels).not.toContain('Reports & Analytics')
    expect(labels).not.toContain('All Assets')
    expect(labels).not.toContain('Asset Transfers')
    expect(labels).not.toContain('Maintenance Records')
  })

  it('filters technician navigation by active capabilities and department scope', () => {
    const permissions = [
      {
        capability: 'support',
        scope: { type: 'DEPARTMENT', departmentId: 'dept-1' },
      },
      {
        capability: 'asset_manage',
        scope: { type: 'DEPARTMENT', departmentId: 'dept-1' },
      },
      {
        capability: 'reporting_read',
        scope: { type: 'ORGANIZATION' },
      },
    ]
    const labels = getVisibleNavigationGroups(
      'TECHNICIAN',
      permissions,
      'dept-1',
    ).flatMap((group) => group.items.map((item) => item.label))

    expect(labels).toEqual(expect.arrayContaining([
      'All Tickets',
      'My Assigned Tickets',
      'All Assets',
      'Asset Transfers',
      'Maintenance Records',
      'Reports & Analytics',
    ]))
    expect(labels).not.toContain('Employees & Departments')

    const otherDepartmentLabels = getVisibleNavigationGroups(
      'TECHNICIAN',
      permissions,
      'dept-2',
    ).flatMap((group) => group.items.map((item) => item.label))
    expect(otherDepartmentLabels).not.toContain('All Assets')
    expect(otherDepartmentLabels).toContain('Reports & Analytics')
    expect(otherDepartmentLabels).toContain('All Tickets')
  })

  it('does not show management navigation to view-only asset users', () => {
    const labels = getVisibleNavigationGroups(
      'TECHNICIAN',
      [{
        capability: 'asset_view',
        scope: { type: 'ORGANIZATION' },
      }],
    ).flatMap((group) => group.items.map((item) => item.label))

    expect(labels).toContain('All Assets')
    expect(labels).not.toContain('Asset Transfers')
    expect(labels).not.toContain('Maintenance Records')
  })
})
