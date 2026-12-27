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
  Volume2,
  VolumeX,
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
  notificationUnreadCount,
  notificationError = false,
  notificationsLoading = false,
  markingNotificationsRead = false,
  onOpenNotification,
  soundEnabled = false,
  onToggleNotificationSound,
  desktopAlerts,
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
  const [searchLoading, setSearchLoading] = useState(false)
  const [searchError, setSearchError] = useState(false)
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [isNotifOpen, setIsNotifOpen] = useState(false)
  const [isAccountOpen, setIsAccountOpen] = useState(false)
  const [failedAvatarUrl, setFailedAvatarUrl] = useState(null)

  const searchInputRef = useRef(null)
  const containerRef = useRef(null)
  const searchRequest = useRef({ id: 0, timer: null, controller: null })

  useEffect(() => {
    const request = searchRequest.current
    return () => {
      request.id += 1
      clearTimeout(request.timer)
      request.controller?.abort()
    }
  }, [])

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

  function handleSearchChange(val) {
    const request = searchRequest.current
    const id = ++request.id
    clearTimeout(request.timer)
    request.controller?.abort()
    setSearchQuery(val)
    setSearchResults([])
    setSearchError(false)
    setIsSearchOpen(Boolean(val.trim()))
    setSearchLoading(Boolean(onSearch && val.trim().length >= 2))
    if (!onSearch || val.trim().length < 2) return
    const controller = new AbortController()
    request.controller = controller
    request.timer = setTimeout(async () => {
      try {
        const results = await onSearch(val.trim(), { signal: controller.signal })
        if (request.id === id) setSearchResults(Array.isArray(results) ? results : [])
      } catch {
        if (request.id === id && !controller.signal.aborted) setSearchError(true)
      } finally {
        if (request.id === id) setSearchLoading(false)
      }
    }, 250)
  }

  const unreadCount = notificationUnreadCount ?? notifications.filter((n) => !n.read).length
  const displayName = user?.displayName || user?.name || ''
  const avatarUrl = user?.avatarUrl && user.avatarUrl !== failedAvatarUrl ? user.avatarUrl : ''

  return (
    <header
      ref={containerRef}
      className="h-16 bg-white/95 backdrop-blur-xs border-b border-zinc-200 px-4 lg:px-6 flex items-center justify-between gap-3 sticky top-0 z-20 shrink-0"
    >
      {/* Left: Mobile Trigger & Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          aria-label="Open navigation"
          className="lg:hidden p-1.5 -ml-1.5 rounded-lg text-zinc-500 hover:text-zinc-950 hover:bg-zinc-100"
        >
          <Menu className="w-5 h-5" />
        </button>

        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-xs truncate">
          <Link
            to={`${basePath}/overview`}
            className="text-zinc-500 hover:text-zinc-900 font-medium truncate"
          >
            {activeGroup}
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
          <span className="font-semibold text-zinc-950 truncate">{activeLabel}</span>
        </nav>
        <span className="hidden shrink-0 rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 font-mono text-[10px] tracking-wide text-zinc-500 uppercase xl:inline-flex">
          {effectiveRole === ROLES.ADMIN ? 'Administration' : effectiveRole === ROLES.TECHNICIAN ? 'Support' : 'Employee'}
        </span>
      </div>

      {/* Center: Global Search */}
      {onSearch ? (
        <div className="relative min-w-0 flex-1 max-w-xs hidden md:block">
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              onFocus={() => searchQuery.trim() && setIsSearchOpen(true)}
              aria-label="Search workspace"
              maxLength={100}
              placeholder="Search"
              autoComplete="off"
              className="w-full h-8 pl-9 pr-10 text-xs bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-950 placeholder:text-zinc-400 focus:bg-white focus:border-zinc-900 focus:outline-none transition-colors"
            />
            <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-medium text-zinc-400 bg-white border border-zinc-200 px-1.5 rounded">
              /
            </kbd>
          </div>

          {isSearchOpen ? (
            <div className="absolute left-0 right-0 mt-1.5 bg-white border border-zinc-200 rounded-xl max-h-80 overflow-y-auto z-50 divide-y divide-zinc-100">
              {searchLoading || searchError || searchQuery.trim().length < 2 ? (
                <div role="status" className="p-4 text-xs text-zinc-500 text-center">
                  {searchLoading ? 'Searching…' : searchError ? 'Search unavailable. Try again.' : 'Type at least 2 characters.'}
                </div>
              ) : searchResults.length === 0 ? (
                <div className="p-4 text-xs text-zinc-500 text-center">
                  No matching records found for &ldquo;<strong>{searchQuery}</strong>&rdquo;.
                </div>
              ) : (
                searchResults.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      handleSearchChange('')
                      if (item.to) navigate(item.to)
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-zinc-50 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <span className="text-xs font-semibold text-zinc-900 font-mono tabular-nums mr-1.5">
                        {item.code}
                      </span>
                      <span className="text-xs text-zinc-950 truncate">{item.title}</span>
                    </div>
                    <span className="text-[11px] text-zinc-500 shrink-0">{item.type}</span>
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
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-zinc-200 bg-zinc-100 text-zinc-800 hover:bg-zinc-100 transition-colors no-underline"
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
            aria-expanded={isNotifOpen}
            className="relative p-1.5 rounded-lg text-zinc-500 hover:text-zinc-950 hover:bg-zinc-100 border border-transparent hover:border-zinc-200 transition-colors"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 ? (
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white" />
            ) : null}
          </button>

          {isNotifOpen ? (
            <div className="fixed top-14 right-4 mt-2 w-80 max-w-[calc(100vw-2rem)] sm:absolute sm:top-auto sm:right-0 sm:w-96 bg-white border border-zinc-200 rounded-xl z-50">
              <div className="px-3.5 py-2.5 border-b border-zinc-200 flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-950">Notifications</span>
                {onMarkAllRead && unreadCount > 0 ? (
                  <button
                    type="button"
                    onClick={() => onMarkAllRead()}
                    disabled={markingNotificationsRead}
                    className="text-[11px] font-medium text-zinc-900 hover:underline"
                  >
                    Mark all read
                  </button>
                ) : null}
              </div>
              {onToggleNotificationSound ? (
                <div className="flex items-center justify-between border-b border-zinc-100 px-3.5 py-2 text-[11px] text-zinc-500">
                  <span>Critical alert sound</span>
                  <button type="button" aria-label="Critical alert sound" aria-pressed={soundEnabled} onClick={onToggleNotificationSound} className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-zinc-700 hover:bg-zinc-50">
                    {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                    {soundEnabled ? 'On' : 'Off'}
                  </button>
                </div>
              ) : null}

              {desktopAlerts ? (
                <div className="flex items-center justify-between gap-3 border-b border-zinc-100 px-3.5 py-2">
                  <button type="button" onClick={desktopAlerts.toggle} aria-pressed={desktopAlerts.enabled}
                    disabled={!desktopAlerts.supported || desktopAlerts.permission === 'denied' || desktopAlerts.requesting}
                    className="rounded-md px-2 py-1.5 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:text-zinc-400">
                    {desktopAlerts.requesting ? 'Requesting permission…' : !desktopAlerts.supported ? 'Desktop Alerts Unavailable' : desktopAlerts.permission === 'denied' ? 'Desktop Alerts Blocked' : desktopAlerts.enabled ? 'Desktop Alerts On' : 'Enable Desktop Alerts'}
                  </button>
                  {desktopAlerts.permission === 'denied' ? <span className="text-[10px] text-zinc-500">Change browser permissions</span> : null}
                </div>
              ) : null}

              <div className="max-h-72 overflow-y-auto divide-y divide-zinc-100">
                {notificationsLoading ? (
                  <div role="status" className="p-4 text-xs text-zinc-500">Loading notifications…</div>
                ) : notificationError ? (
                  <div role="alert" className="p-4 text-xs text-rose-700">Unable to refresh notifications.</div>
                ) : notifications.length === 0 ? (
                  <div className="p-4 text-xs text-zinc-500 text-center">
                    No new notifications.
                  </div>
                ) : (
                  notifications.slice(0, 5).map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        setIsNotifOpen(false)
                        if (onOpenNotification) onOpenNotification(n)
                        else if (n.to) navigate(n.to)
                      }}
                      className={`w-full text-left p-3 hover:bg-zinc-50 transition-colors flex items-start gap-2.5 ${
                        n.read ? 'opacity-75' : 'bg-zinc-50/70'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                          n.read ? 'bg-transparent' : 'bg-rose-500'
                        }`}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-semibold text-zinc-950 truncate">
                          {n.title}
                          {n.critical ? <span className="ml-1.5 rounded-md border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-medium text-rose-700">Critical</span> : null}
                        </div>
                        <div className="text-[11px] text-zinc-500 line-clamp-2 mt-0.5">
                          {n.body}
                        </div>
                        <div className="text-[10px] text-zinc-400 mt-1">{n.time}</div>
                      </div>
                    </button>
                  ))
                )}
              </div>

              <div className="px-3.5 py-2 border-t border-zinc-200 bg-zinc-50 text-center">
                <Link
                  to={`${basePath}/notifications`}
                  onClick={() => setIsNotifOpen(false)}
                  className="text-xs font-medium text-zinc-900 hover:underline"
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
            aria-label={`${displayName || 'User'} profile`}
            aria-expanded={isAccountOpen}
            aria-controls="topbar-profile-menu"
            onClick={() => {
              setIsNotifOpen(false)
              setIsAccountOpen((prev) => !prev)
            }}
            className="flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-lg hover:bg-zinc-100 border border-transparent hover:border-zinc-200 transition-colors"
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={displayName || 'User'}
                onError={() => setFailedAvatarUrl(avatarUrl)}
                className="w-7 h-7 rounded-lg object-cover border border-zinc-200 shrink-0"
              />
            ) : (
              <div className="w-7 h-7 rounded-lg bg-zinc-800 text-white text-xs font-semibold flex items-center justify-center shrink-0">
                {getInitials(displayName)}
              </div>
            )}
            <div className="hidden md:block text-left leading-tight">
              <div className="text-xs font-semibold text-zinc-950">
                {displayName || 'User'}
              </div>
              <div className="text-[10px] text-zinc-500 font-mono uppercase tracking-wide">{normalizedRole}</div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-zinc-400 hidden md:inline" />
          </button>

          {isAccountOpen ? (
            <div id="topbar-profile-menu" className="absolute right-0 mt-2 w-56 bg-white border border-zinc-200 rounded-xl z-50 py-1.5">
              <div className="px-3.5 py-2 border-b border-zinc-200 flex items-center gap-2.5">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={displayName || 'User'}
                    onError={() => setFailedAvatarUrl(avatarUrl)}
                    className="w-8 h-8 rounded-lg object-cover border border-zinc-200 shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-lg bg-zinc-800 text-white text-xs font-semibold flex items-center justify-center shrink-0">
                    {getInitials(displayName)}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-zinc-950 truncate">
                    {displayName || 'Authenticated User'}
                  </div>
                  <div className="text-[11px] text-zinc-500 truncate">
                    {user?.email || ''}
                  </div>
                </div>
              </div>

              <div className="py-1">
                <Link
                  to={`${basePath}/settings`}
                  onClick={() => setIsAccountOpen(false)}
                  className="w-full px-3.5 py-1.5 text-left text-xs text-zinc-950 hover:bg-zinc-50 flex items-center gap-2"
                >
                  <Settings className="w-3.5 h-3.5 text-zinc-500" />
                  Account &amp; System Settings
                </Link>
              </div>

              {onSignOut ? (
                <div className="border-t border-zinc-200 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setIsAccountOpen(false)
                      onSignOut()
                    }}
                    className="w-full px-3.5 py-1.5 text-left text-xs text-rose-600 hover:bg-rose-50 flex items-center gap-2"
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
