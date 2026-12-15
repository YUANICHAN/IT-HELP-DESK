import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeftRight,
  Bell,
  ChevronDown,
  ChevronRight,
  LogOut,
  Menu,
  Search,
  Settings,
} from 'lucide-react'
import { useAuth } from '../../features/auth/useAuth.js'
import {
  NAV_GROUPS,
  ROLES,
  getRoleBasePath,
  hasTechnicianWorkspaceAccess,
  normalizeRole,
} from '../config/navigation.js'

function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'U'
}

export default function Topbar({
  user,
  permissions: permissionsProp,
  onOpenMobileSidebar,
  onSignOut,
  notifications = [],
  onMarkAllRead,
  onSearch,
}) {
  const location = useLocation()
  const navigate = useNavigate()
  const auth = useAuth()
  const permissions = permissionsProp ?? auth?.identity?.permissions ?? []

  const normalizedRole = normalizeRole(user?.role)
  const canSwitchToTechnician =
    normalizedRole === ROLES.ADMIN && hasTechnicianWorkspaceAccess(permissions)
  const isInTechnicianWorkspace =
    canSwitchToTechnician && location.pathname.startsWith('/technician')

  const effectiveRole = isInTechnicianWorkspace ? ROLES.TECHNICIAN : normalizedRole
  const basePath = getRoleBasePath(effectiveRole)

  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [isNotifOpen, setIsNotifOpen] = useState(false)
  const [isAccountOpen, setIsAccountOpen] = useState(false)
  const [failedAvatarUrl, setFailedAvatarUrl] = useState(null)

  const searchInputRef = useRef(null)
  const containerRef = useRef(null)

  useEffect(() => {
    function handleKeyDown(e) {
      const tag = document.activeElement?.tagName
      if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
        e.preventDefault()
        searchInputRef.current?.focus()
      }
      if (e.key === 'Escape') {
        setIsSearchOpen(false)
        setIsNotifOpen(false)
        setIsAccountOpen(false)
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [])

  useEffect(() => {
    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsSearchOpen(false)
        setIsNotifOpen(false)
        setIsAccountOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const currentSegment = location.pathname.replace(basePath, '').replace(/^\/+/, '').split('/')[0] || 'overview'
  let activeGroup = 'Workspace'
  let activeLabel = 'Overview'
  for (const group of NAV_GROUPS) {
    const match = group.items.find((i) => i.path === currentSegment)
    if (match) {
      activeGroup = group.group
      activeLabel = match.label
      break
    }
  }

  async function handleSearchChange(val) {
    setSearchQuery(val)
    if (!val.trim()) {
      setSearchResults([])
      setIsSearchOpen(false)
      return
    }
    setIsSearchOpen(true)
    if (onSearch) {
      const results = await onSearch(val.trim())
      setSearchResults(Array.isArray(results) ? results : [])
    }
  }

  const unreadCount = notifications.filter((n) => !n.read).length
  const displayName = user?.displayName || user?.name || ''
  const avatarUrl = user?.avatarUrl && user.avatarUrl !== failedAvatarUrl ? user.avatarUrl : ''

  return (
    <header
      ref={containerRef}
      className="h-14 bg-white border-b border-[#E7EAF0] px-4 lg:px-6 flex items-center justify-between gap-3 sticky top-0 z-20 shrink-0"
    >
      {/* Left: Mobile Trigger & Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          aria-label="Open navigation"
          className="lg:hidden p-1.5 -ml-1.5 rounded-[6px] text-[#667085] hover:text-[#172033] hover:bg-slate-100"
        >
          <Menu className="w-5 h-5" />
        </button>

        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm truncate">
          <Link
            to={`${basePath}/overview`}
            className="text-[#667085] hover:text-[#2563EB] font-medium truncate"
          >
            {activeGroup}
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-[#98A2B3] shrink-0" />
          <span className="font-semibold text-[#172033] truncate">{activeLabel}</span>
        </nav>
      </div>

      {/* Center: Global Search */}
      {effectiveRole !== ROLES.ADMIN ? (
        <div className="relative flex-1 max-w-md hidden sm:block">
          <div className="relative">
            <Search className="w-4 h-4 text-[#98A2B3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              onFocus={() => searchQuery.trim() && setIsSearchOpen(true)}
              placeholder="Search tickets (TCK-...), assets (AST-...), or staff..."
              autoComplete="off"
              className="w-full h-8 pl-9 pr-10 text-xs bg-[#F6F8FB] border border-[#E7EAF0] rounded-[6px] text-[#172033] placeholder:text-[#98A2B3] focus:bg-white focus:border-[#2563EB] focus:outline-none transition-colors"
            />
            <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-medium text-[#98A2B3] bg-white border border-[#E7EAF0] px-1.5 rounded">
              /
            </kbd>
          </div>

          {isSearchOpen ? (
            <div className="absolute left-0 right-0 mt-1.5 bg-white border border-[#E7EAF0] rounded-[7px] shadow-lg max-h-80 overflow-y-auto z-50 divide-y divide-[#E7EAF0]">
              {searchResults.length === 0 ? (
                <div className="p-4 text-xs text-[#667085] text-center">
                  No matching records found for &ldquo;<strong>{searchQuery}</strong>&rdquo;.
                </div>
              ) : (
                searchResults.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setIsSearchOpen(false)
                      setSearchQuery('')
                      if (item.to) navigate(item.to)
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-[#F6F8FB] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <span className="text-xs font-semibold text-[#2563EB] tabular-nums mr-1.5">
                        {item.code}
                      </span>
                      <span className="text-xs text-[#172033] truncate">{item.title}</span>
                    </div>
                    <span className="text-[11px] text-[#667085] shrink-0">{item.type}</span>
                  </button>
                ))
              )}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Right: Workspace Switcher (Admins with Capabilities), Notifications & Account */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {canSwitchToTechnician ? (
          <Link
            to={isInTechnicianWorkspace ? '/admin/overview' : '/technician/overview'}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] text-xs font-medium border border-[#D1E0FF] bg-[#EFF4FF] text-[#1D4ED8] hover:bg-[#DBEAFE] transition-colors no-underline"
            title={
              isInTechnicianWorkspace
                ? 'Return to System Administration Console'
                : 'Switch to Operational Technician Workspace'
            }
          >
            <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">
              {isInTechnicianWorkspace ? 'Admin Console' : 'Technician Workspace'}
            </span>
          </Link>
        ) : null}

        {/* Notifications Popover */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setIsAccountOpen(false)
              setIsNotifOpen((prev) => !prev)
            }}
            aria-label="Notifications"
            className="relative p-1.5 rounded-[6px] text-[#667085] hover:text-[#172033] hover:bg-slate-100 border border-transparent hover:border-[#E7EAF0] transition-colors"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 ? (
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#2563EB] ring-2 ring-white" />
            ) : null}
          </button>

          {isNotifOpen ? (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-[#E7EAF0] rounded-[7px] shadow-lg z-50">
              <div className="px-3.5 py-2.5 border-b border-[#E7EAF0] flex items-center justify-between">
                <span className="text-xs font-semibold text-[#172033]">Notifications</span>
                {onMarkAllRead && unreadCount > 0 ? (
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    className="text-[11px] font-medium text-[#2563EB] hover:underline"
                  >
                    Mark all read
                  </button>
                ) : null}
              </div>

              <div className="max-h-72 overflow-y-auto divide-y divide-[#E7EAF0]">
                {notifications.length === 0 ? (
                  <div className="p-4 text-xs text-[#667085] text-center">
                    No new notifications.
                  </div>
                ) : (
                  notifications.slice(0, 5).map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        setIsNotifOpen(false)
                        if (n.to) navigate(n.to)
                      }}
                      className={`w-full text-left p-3 hover:bg-[#F6F8FB] transition-colors flex items-start gap-2.5 ${
                        n.read ? 'opacity-75' : 'bg-blue-50/30'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                          n.read ? 'bg-transparent' : 'bg-[#2563EB]'
                        }`}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-semibold text-[#172033] truncate">
                          {n.title}
                        </div>
                        <div className="text-[11px] text-[#667085] line-clamp-2 mt-0.5">
                          {n.body}
                        </div>
                        <div className="text-[10px] text-[#98A2B3] mt-1">{n.time}</div>
                      </div>
                    </button>
                  ))
                )}
              </div>

              <div className="px-3.5 py-2 border-t border-[#E7EAF0] bg-[#F6F8FB] text-center">
                <Link
                  to={`${basePath}/notifications`}
                  onClick={() => setIsNotifOpen(false)}
                  className="text-xs font-medium text-[#2563EB] hover:underline"
                >
                  View all notifications
                </Link>
              </div>
            </div>
          ) : null}
        </div>

        {/* Account Menu */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setIsNotifOpen(false)
              setIsAccountOpen((prev) => !prev)
            }}
            className="flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-[6px] hover:bg-slate-100 border border-transparent hover:border-[#E7EAF0] transition-colors"
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={displayName || 'User'}
                onError={() => setFailedAvatarUrl(avatarUrl)}
                className="w-7 h-7 rounded-[6px] object-cover border border-[#E7EAF0] shrink-0"
              />
            ) : (
              <div className="w-7 h-7 rounded-[6px] bg-slate-800 text-white text-xs font-semibold flex items-center justify-center shrink-0">
                {getInitials(displayName)}
              </div>
            )}
            <div className="hidden md:block text-left leading-tight">
              <div className="text-xs font-semibold text-[#172033]">
                {displayName || 'User'}
              </div>
              <div className="text-[10px] text-[#667085]">{normalizedRole}</div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-[#98A2B3] hidden md:inline" />
          </button>

          {isAccountOpen ? (
            <div className="absolute right-0 mt-2 w-56 bg-white border border-[#E7EAF0] rounded-[7px] shadow-lg z-50 py-1.5">
              <div className="px-3.5 py-2 border-b border-[#E7EAF0] flex items-center gap-2.5">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={displayName || 'User'}
                    onError={() => setFailedAvatarUrl(avatarUrl)}
                    className="w-8 h-8 rounded-[6px] object-cover border border-[#E7EAF0] shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-[6px] bg-slate-800 text-white text-xs font-semibold flex items-center justify-center shrink-0">
                    {getInitials(displayName)}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#172033] truncate">
                    {displayName || 'Authenticated User'}
                  </div>
                  <div className="text-[11px] text-[#667085] truncate">
                    {user?.email || ''}
                  </div>
                </div>
              </div>

              <div className="py-1">
                <Link
                  to={`${basePath}/settings`}
                  onClick={() => setIsAccountOpen(false)}
                  className="w-full px-3.5 py-1.5 text-left text-xs text-[#172033] hover:bg-[#F6F8FB] flex items-center gap-2"
                >
                  <Settings className="w-3.5 h-3.5 text-[#667085]" />
                  Account &amp; System Settings
                </Link>
              </div>

              {onSignOut ? (
                <div className="border-t border-[#E7EAF0] pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setIsAccountOpen(false)
                      onSignOut()
                    }}
                    className="w-full px-3.5 py-1.5 text-left text-xs text-red-600 hover:bg-red-50 flex items-center gap-2"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign out
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </header>
  )
}