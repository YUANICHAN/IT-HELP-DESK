import { NavLink, useLocation } from 'react-router-dom'
import { X } from 'lucide-react'
import { env } from '../config/env.js'
import {
  ROLES,
  getRoleBasePath,
  getVisibleNavigationGroups,
  hasTechnicianWorkspaceAccess,
  normalizeRole,
} from '../config/navigation.js'

export default function Sidebar({ role, permissions, departmentId, isOpen, onClose, isCollapsed = false, onToggleCollapse, counts = {} }) {
  const location = useLocation()
  const normalizedRole = normalizeRole(role)
  const isAdminInTechnicianView = normalizedRole === ROLES.ADMIN && location.pathname.startsWith('/technician') && hasTechnicianWorkspaceAccess(permissions)
  const effectiveRole = isAdminInTechnicianView ? ROLES.TECHNICIAN : normalizedRole
  const basePath = getRoleBasePath(effectiveRole)
  const navigationGroups = getVisibleNavigationGroups(effectiveRole, permissions, departmentId)

  return (
    <>
      {isOpen ? <div onClick={onClose} className="fixed inset-0 z-30 bg-zinc-950/40 lg:hidden" aria-hidden="true" /> : null}
      <aside
        aria-label="Primary Navigation"
        id="primary-sidebar"
        className={[
          'fixed inset-y-0 left-0 z-40 flex h-dvh w-64 shrink-0 flex-col border-r border-zinc-200 bg-white text-zinc-950 transition-[width,transform] duration-200 ease-in-out motion-reduce:transition-none',
          isCollapsed ? 'lg:w-16' : 'lg:w-64',
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
        ].join(' ')}
      >
        <div className="relative flex h-16 shrink-0 items-center justify-between border-b border-zinc-200 px-4">
          <NavLink to={`${basePath}/overview`} onClick={onClose} aria-label={`${env.appName} overview`} title={isCollapsed ? env.appName : undefined} className={`flex min-w-0 items-center gap-2.5 no-underline lg:pr-9 ${isCollapsed ? 'lg:hidden' : ''}`}>
            <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-zinc-200 bg-white">
              <img src={`${import.meta.env.BASE_URL}lawflaw-logo.webp`} alt="" className="absolute top-1/2 left-1/2 h-[72px] w-[72px] max-w-none -translate-x-1/2 -translate-y-1/2 contrast-[1.12]" />
            </div>
            <div className={`leading-tight ${isCollapsed ? 'lg:hidden' : ''}`}>
              <div className="text-sm font-semibold tracking-tight text-zinc-950">{env.appName}</div>
              <div className="mt-1 text-[10px] tracking-wider text-zinc-400 uppercase">Enterprise ITSM</div>
            </div>
          </NavLink>
          <button type="button" onClick={onClose} aria-label="Close menu" className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-50 hover:text-zinc-950 lg:hidden">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
          {onToggleCollapse ? (
            <button
              aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-expanded={!isCollapsed}
              aria-controls="primary-sidebar"
              title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="absolute top-1/2 right-3.5 hidden h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg border border-transparent text-zinc-500 transition-colors hover:border-zinc-200 hover:bg-zinc-50 hover:text-zinc-950 lg:flex"
              onClick={onToggleCollapse}
              type="button"
            >
              <span
                aria-hidden="true"
                className={`flex h-4 w-4 flex-col items-center justify-between py-0.5 transition-transform duration-200 ease-in-out motion-reduce:transition-none ${isCollapsed ? 'rotate-180' : 'rotate-0'}`}
              >
                <span className="h-[1.5px] w-4 rounded-full bg-current" />
                <span className={`h-[1.5px] rounded-full bg-current transition-[width] duration-200 ease-in-out motion-reduce:transition-none ${isCollapsed ? 'w-4' : 'w-2.5'}`} />
                <span className="h-[1.5px] w-4 rounded-full bg-current" />
              </span>
            </button>
          ) : null}
        </div>

        <nav className={`min-h-0 flex-1 space-y-5 overflow-y-auto py-5 ${isCollapsed ? 'px-3 lg:px-2' : 'px-3'}`}>
          {navigationGroups.map((group) => (
            <div key={group.group}>
              <div className={`mb-2 px-2 text-[10px] font-medium tracking-wider text-zinc-400 uppercase ${isCollapsed ? 'lg:sr-only' : ''}`}>{group.group}</div>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon
                  const label = normalizedRole === ROLES.EMPLOYEE && item.employeeLabel ? item.employeeLabel : item.label
                  const count = counts[item.id] || 0
                  return (
                    <NavLink key={item.id} to={`${basePath}/${item.path}`} onClick={onClose} aria-label={label} title={isCollapsed ? label : undefined}
                      className={({ isActive }) => [
                        'flex min-h-9 w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium no-underline transition-colors',
                        isCollapsed ? 'lg:justify-center lg:px-0' : '',
                        isActive ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:bg-zinc-50 hover:text-zinc-950',
                      ].join(' ')}
                    >
                      {({ isActive }) => (
                        <>
                          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span className={`truncate ${isCollapsed ? 'lg:sr-only' : ''}`}>{label}</span>
                          {count > 0 ? <span className={`ml-auto rounded-md border px-1.5 font-mono text-[10px] ${isCollapsed ? 'lg:hidden' : ''} ${isActive ? 'border-white/20 bg-white/10 text-white' : 'border-zinc-200 bg-zinc-100 text-zinc-700'}`}>{count}</span> : null}
                        </>
                      )}
                    </NavLink>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

      </aside>
    </>
  )
}
