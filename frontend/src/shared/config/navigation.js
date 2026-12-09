import {
  ArrowLeftRight,
  BarChart3,
  Bell,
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
  IT_STAFF: 'IT Staff',
  EMPLOYEE: 'Employee',
}

/**
 * Normalizes backend role strings (e.g. 'admin', 'it_staff', 'employee')
 * to the UI display roles: 'Administrator' | 'IT Staff' | 'Employee'.
 */
export function normalizeRole(rawRole) {
  if (!rawRole) return ROLES.EMPLOYEE
  const key = String(rawRole).trim().toLowerCase().replace(/[\s-]+/g, '_')
  if (key === 'administrator' || key === 'admin') return ROLES.ADMIN
  if (
    key === 'it_staff' ||
    key === 'staff' ||
    key === 'agent' ||
    key === 'technician' ||
    key === 'supervisor'
  ) {
    return ROLES.IT_STAFF
  }
  return ROLES.EMPLOYEE
}

/**
 * Returns the route prefix for the normalized role.
 */
export function getRoleBasePath(role) {
  const normalized = normalizeRole(role)
  if (normalized === ROLES.ADMIN) return '/admin'
  if (normalized === ROLES.IT_STAFF) return '/it-staff'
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
        roles: [ROLES.ADMIN, ROLES.IT_STAFF, ROLES.EMPLOYEE],
      },
      {
        id: 'all-tickets',
        label: 'All Tickets',
        employeeLabel: 'My Tickets',
        path: 'tickets',
        icon: Ticket,
        roles: [ROLES.ADMIN, ROLES.IT_STAFF, ROLES.EMPLOYEE],
      },
      {
        id: 'my-tickets',
        label: 'My Assigned Tickets',
        path: 'my-tickets',
        icon: Inbox,
        roles: [ROLES.ADMIN, ROLES.IT_STAFF],
      },
      {
        id: 'submit-request',
        label: 'Submit a Request',
        path: 'submit-request',
        icon: PlusCircle,
        roles: [ROLES.ADMIN, ROLES.IT_STAFF, ROLES.EMPLOYEE],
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
        roles: [ROLES.ADMIN, ROLES.IT_STAFF],
      },
      {
        id: 'assigned-assets',
        label: 'Assigned Assets',
        path: 'assigned-assets',
        icon: MonitorSmartphone,
        roles: [ROLES.ADMIN, ROLES.IT_STAFF, ROLES.EMPLOYEE],
      },
      {
        id: 'asset-transfers',
        label: 'Asset Transfers',
        path: 'asset-transfers',
        icon: ArrowLeftRight,
        roles: [ROLES.ADMIN, ROLES.IT_STAFF],
      },
      {
        id: 'maintenance',
        label: 'Maintenance Records',
        path: 'maintenance',
        icon: Wrench,
        roles: [ROLES.ADMIN, ROLES.IT_STAFF],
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
        roles: [ROLES.ADMIN, ROLES.IT_STAFF],
      },
      {
        id: 'reports',
        label: 'Reports & Analytics',
        path: 'reports',
        icon: BarChart3,
        roles: [ROLES.ADMIN, ROLES.IT_STAFF],
      },
      {
        id: 'notifications',
        label: 'Notifications',
        path: 'notifications',
        icon: Bell,
        roles: [ROLES.ADMIN, ROLES.IT_STAFF, ROLES.EMPLOYEE],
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
        roles: [ROLES.ADMIN, ROLES.IT_STAFF, ROLES.EMPLOYEE],
      },
    ],
  },
]