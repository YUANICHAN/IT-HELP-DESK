import { describe, expect, it } from 'vitest'
import { NAV_GROUPS, ROLES } from './navigation.js'

function visibleLabels(role) {
  return NAV_GROUPS.flatMap((group) =>
    group.items
      .filter((item) => item.roles.includes(role))
      .map((item) => item.label),
  )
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

  it('keeps operational navigation available to technicians', () => {
    const labels = visibleLabels(ROLES.TECHNICIAN)

    expect(labels).toEqual(
      expect.arrayContaining([
        'All Tickets',
        'My Assigned Tickets',
        'All Assets',
        'Assigned Assets',
        'Asset Transfers',
        'Maintenance Records',
        'Reports & Analytics',
      ]),
    )
  })
})
