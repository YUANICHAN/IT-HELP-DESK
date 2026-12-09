import { NavLink } from 'react-router-dom'
import { ShieldCheck, X } from 'lucide-react'
import { env } from '../config/env.js'
import { NAV_GROUPS, ROLES, getRoleBasePath, normalizeRole } from '../config/navigation.js'

function getRoleBadgeClasses(role) {
  if (role === ROLES.ADMIN) {
    return 'bg-blue-500/20 text-blue-300 border-blue-500/30'
  }
  if (role === ROLES.IT_STAFF) {
    return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
  }
  return 'bg-slate-500/25 text-slate-300 border-slate-500/30'
}

export default function Sidebar({ role, isOpen, onClose, counts = {} }) {
  const normalizedRole = normalizeRole(role)
  const basePath = getRoleBasePath(normalizedRole)

  return (
    <>
      {/* Mobile Sidebar Backdrop */}
      {isOpen ? (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-slate-900/50 z-30 lg:hidden transition-opacity"
          aria-hidden="true"
        />
      ) : null}

      <aside
        aria-label="Primary Navigation"
        className={[
          'fixed inset-y-0 left-0 z-40 h-dvh w-64 bg-[#151F2E] text-white flex flex-col border-r border-[#233044]',
          'transform transition-transform duration-200 ease-in-out shrink-0 select-none',
          'lg:fixed lg:top-0 lg:h-screen',
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
        ].join(' ')}
      >
        {/* Brand Header */}
        <div className="h-14 px-4 flex items-center justify-between border-b border-[#233044] shrink-0">
          <NavLink
            to={`${basePath}/overview`}
            onClick={onClose}
            className="flex items-center gap-2.5"
          >
            <div className="w-7 h-7 rounded-[6px] bg-[#2563EB] flex items-center justify-center text-white shadow-xs">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="leading-tight">
              <div className="text-sm font-semibold tracking-tight text-white">
                {env.appName}
              </div>
              <div className="text-[10px] font-medium uppercase tracking-wider text-[#8A99B3]">
                Enterprise ITSM
              </div>
            </div>
          </NavLink>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="lg:hidden p-1.5 rounded text-[#8A99B3] hover:text-white hover:bg-[#1E293B]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Groups */}
        <nav className="min-h-0 flex-1 overflow-y-auto py-3 px-2.5 space-y-5">
          {NAV_GROUPS.map((group) => {
            const visibleItems = group.items.filter((item) =>
              item.roles.includes(normalizedRole)
            )
            if (!visibleItems.length) return null

            return (
              <div key={group.group}>
                <div className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#8A99B3]">
                  {group.group}
                </div>
                <div className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const Icon = item.icon
                    const label =
                      normalizedRole === ROLES.EMPLOYEE && item.employeeLabel
                        ? item.employeeLabel
                        : item.label
                    const to = `${basePath}/${item.path}`
                    const count = counts[item.id] || 0

                    return (
                      <NavLink
                        key={item.id}
                        to={to}
                        onClick={onClose}
                        className={({ isActive }) =>
                          [
                            'w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[6px] text-xs font-medium transition-colors',
                            isActive
                              ? 'bg-[#2563EB] text-white shadow-xs'
                              : 'text-slate-300 hover:text-white hover:bg-[#1E293B]',
                          ].join(' ')
                        }
                      >
                        {({ isActive }) => (
                          <>
                            <Icon
                              className={`w-4 h-4 shrink-0 ${
                                isActive ? 'text-white' : 'text-[#8A99B3]'
                              }`}
                            />
                            <span className="truncate">{label}</span>
                            {count > 0 ? (
                              <span
                                className={`ml-auto text-[11px] tabular-nums px-1.5 py-0.2 rounded ${
                                  item.id === 'notifications'
                                    ? 'bg-[#2563EB] text-white font-semibold'
                                    : 'bg-white/10 text-slate-200'
                                }`}
                              >
                                {count}
                              </span>
                            ) : null}
                          </>
                        )}
                      </NavLink>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </nav>

        {/* Sidebar Footer */}
        <div className="p-3 border-t border-[#233044] text-[11px] text-[#8A99B3] flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            System Operational
          </span>
          <span className="tabular-nums">v4.12.0</span>
        </div>
      </aside>
    </>
  )
}