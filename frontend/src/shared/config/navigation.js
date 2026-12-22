import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  ClipboardList,
  Inbox,
  Laptop,
  LayoutDashboard,
  MonitorSmartphone,
  PlusCircle,
  Settings,
  Ticket,
  Users,
  Wrench,
} from 'lucide-react'

export const ROLES = {
  ADMIN: 'Administrator',
  TECHNICIAN: 'Technician',
  EMPLOYEE: 'Employee',
}
export function normalizeRole(rawRole) {
  if (!rawRole) return ROLES.EMPLOYEE
  const key = String(rawRole).trim().toLowerCase().replace(/[\s-]+/g, '_')
  if (key === 'administrator' || key === 'admin') return ROLES.ADMIN
  if (key === 'technician' || key === 'it_staff' || key === 'staff' || key === 'agent') {
    return ROLES.TECHNICIAN
  }
  return ROLES.EMPLOYEE
}

export function getRoleBasePath(role, pathname = '') {
  const normalized = normalizeRole(role)
  if (normalized === ROLES.ADMIN) {
    if (pathname.startsWith('/technician')) return '/technician'
    return '/admin'
  }
  if (normalized === ROLES.TECHNICIAN) return '/technician'
  return '/employee'
}

export const NAV_GROUPS = [
  {
    group: 'Workspace',
    items: [
      {
        id: 'overview',
        label: 'Overview',
        path: 'overview',
        icon: LayoutDashboard,
        roles: [ROLES.ADMIN, ROLES.TECHNICIAN, ROLES.EMPLOYEE],
      },
      {
        id: 'all-tickets',
        label: 'All Tickets',
        employeeLabel: 'My Tickets',
        path: 'tickets',
        icon: Ticket,
        roles: [ROLES.TECHNICIAN, ROLES.EMPLOYEE],
        anyCapabilities: ['support', 'ticket_triage', 'department_supervise'],
      },
      {
        id: 'my-tickets',
        label: 'My Assigned Tickets',
        path: 'my-tickets',
        icon: Inbox,
        roles: [ROLES.TECHNICIAN],
        anyCapabilities: ['support'],
      },
      {
        id: 'submit-request',
        label: 'Submit a Request',
        path: 'submit-request',
        icon: PlusCircle,
        roles: [ROLES.TECHNICIAN, ROLES.EMPLOYEE],
      },
    ],
  },
  {
    group: 'Asset Management',
    items: [
      {
        id: 'all-assets',
        label: 'All Assets',
        path: 'assets',
        icon: Laptop,
        roles: [ROLES.TECHNICIAN],
        anyCapabilities: ['asset_manage', 'asset_view', 'support', 'department_supervise'],
        departmentScoped: true,
      },
      {
        id: 'assigned-assets',
        label: 'Assigned Assets',
        path: 'assigned-assets',
        icon: MonitorSmartphone,
        roles: [ROLES.TECHNICIAN, ROLES.EMPLOYEE],
      },
      {
        id: 'asset-transfers',
        label: 'Asset Transfers',
        path: 'asset-transfers',
        icon: ArrowLeftRight,
        roles: [ROLES.TECHNICIAN],
        anyCapabilities: ['asset_manage'],
      },
      {
        id: 'maintenance',
        label: 'Maintenance Records',
        path: 'maintenance',
        icon: Wrench,
        roles: [ROLES.TECHNICIAN],
        anyCapabilities: ['asset_manage'],
      },
    ],
  },
  {
    group: 'Organization',
    items: [
      {
        id: 'employees',
        label: 'Employees & Departments',
        path: 'employees',
        icon: Users,
        roles: [ROLES.ADMIN],
      },
      {
        id: 'audit-logs',
        label: 'Audit & Activity Logs',
        path: 'audit-logs',
        icon: ClipboardList,
        roles: [ROLES.ADMIN],
      },
      {
        id: 'reports',
        label: 'Reports & Analytics',
        path: 'reports',
        icon: BarChart3,
        roles: [ROLES.TECHNICIAN],
        anyCapabilities: ['reporting_read'],
        departmentScoped: true,
      },
      {
        id: 'notifications',
        label: 'Notifications',
        path: 'notifications',
        icon: Bell,
        roles: [ROLES.ADMIN, ROLES.TECHNICIAN, ROLES.EMPLOYEE],
      },
    ],
  },
  {
    group: 'System',
    items: [
      {
        id: 'settings',
        label: 'Settings',
        path: 'settings',
        icon: Settings,
        roles: [ROLES.ADMIN, ROLES.TECHNICIAN, ROLES.EMPLOYEE],
      },
    ],
  },
]

export function hasAnyCapability(permissions, capabilities, departmentId) {
  if (!Array.isArray(permissions) || !Array.isArray(capabilities)) return false

  return permissions.some((permission) => {
    if (!capabilities.includes(permission.capability)) return false
    if (permission.scope?.type === 'ORGANIZATION') return true
    if (permission.scope?.type !== 'DEPARTMENT') return false
    return !departmentId || permission.scope.departmentId === departmentId
  })
}

export const TECHNICIAN_WORKSPACE_CAPABILITIES = [
  'support',
  'ticket_triage',
  'asset_manage',
  'asset_view',
  'department_supervise',
  'reporting_read',
]

export function hasTechnicianWorkspaceAccess(permissions) {
  return hasAnyCapability(permissions, TECHNICIAN_WORKSPACE_CAPABILITIES)
}

export function navigationItemIsVisible(item, role, permissions, departmentId) {
  if (!item.roles.includes(normalizeRole(role))) return false
  if (!item.anyCapabilities) return true
  return hasAnyCapability(
    permissions,
    item.anyCapabilities,
    item.departmentScoped ? departmentId : undefined,
  )
}

export function getVisibleNavigationGroups(role, permissions, departmentId) {
  return NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) =>
      navigationItemIsVisible(item, role, permissions, departmentId),
    ),
  })).filter((group) => group.items.length > 0)
}
