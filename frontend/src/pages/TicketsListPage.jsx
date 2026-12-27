import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useLocation } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Plus, Search } from 'lucide-react'
import { useAuth } from '../features/auth/useAuth.js'
import { fetchQueue, fetchTickets } from '../shared/api/ticketsApi.js'
import { ticketKeys } from '../shared/api/queryKeys.js'
import { ROLES, getRoleBasePath, normalizeRole } from '../shared/config/navigation.js'
import { PriorityBadge, TicketStatusBadge } from '../shared/components/ItsmBadges.jsx'
import { createdDateFilters, manilaDateKey, TICKET_TIME_ZONE } from '../shared/utils/ticketDates.js'

const dateFormatter = new Intl.DateTimeFormat('en-PH', {
  timeZone: TICKET_TIME_ZONE, year: 'numeric', month: 'short', day: '2-digit',
})
const timeFormatter = new Intl.DateTimeFormat('en-PH', {
  timeZone: TICKET_TIME_ZONE, hour: '2-digit', minute: '2-digit', hour12: true,
})

function TicketTimestamp({ value }) {
  const date = value ? new Date(value) : null
  if (!date || Number.isNaN(date.getTime())) return <span aria-label="Date not recorded">—</span>
  return (
    <time dateTime={date.toISOString()} title={`${dateFormatter.format(date)} ${timeFormatter.format(date)} · Asia/Manila`}>
      <span className="block">{dateFormatter.format(date)}</span>
      <span className="block text-[11px] text-zinc-400">{timeFormatter.format(date)}</span>
    </time>
  )
}

const TICKET_STATUS_OPTIONS = [
  { value: '', label: 'Status: All' },
  { value: 'NEW', label: 'New' },
  { value: 'TRIAGED', label: 'Triaged' },
  { value: 'ASSIGNED', label: 'Assigned' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'WAITING_APPROVAL', label: 'Waiting Approval' },
  { value: 'WAITING_REQUESTER', label: 'Waiting Requester' },
  { value: 'WAITING_VENDOR', label: 'Waiting Vendor' },
  { value: 'RESOLVED', label: 'Resolved' },
  { value: 'CLOSED', label: 'Closed' },
  { value: 'CANCELLED', label: 'Cancelled' },
]

function getInitials(name) {
  if (!name) return '?'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function UserProfileCell({ user, fallbackText = '—', isMuted = false }) {
  if (!user?.displayName) {
    return (
      <span className={isMuted ? 'text-zinc-400 italic' : 'text-zinc-500'}>
        {fallbackText}
      </span>
    )
  }

  const avatarSrc = user.avatarUrl || user.profilePicture || user.avatar || null

  return (
    <div className="inline-flex items-center gap-2 min-w-0">
      {avatarSrc ? (
        <img
          src={avatarSrc}
          alt={user.displayName}
          className="w-6 h-6 rounded-full object-cover border border-zinc-200 shrink-0"
        />
      ) : (
        <span
          aria-hidden="true"
          className="w-6 h-6 rounded-full bg-zinc-100 text-zinc-900 border border-zinc-200 text-[10px] font-semibold inline-flex items-center justify-center shrink-0"
        >
          {getInitials(user.displayName)}
        </span>
      )}
      <div className="min-w-0 leading-tight">
        <div className="text-zinc-950 font-medium truncate">{user.displayName}</div>
        {user.email ? (
          <div className="text-[11px] text-zinc-500 truncate">{user.email}</div>
        ) : null}
      </div>
    </div>
  )
}

export default function TicketsListPage({ onlyAssignedToMe = false }) {
  const { user } = useAuth()
  const location = useLocation()
  const normalizedRole = normalizeRole(user?.role)
  const basePath = getRoleBasePath(user?.role, location.pathname)
  const isEmployee = normalizedRole === ROLES.EMPLOYEE

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [sortBy, setSortBy] = useState('-updatedAt')
  const [dateFilter, setDateFilter] = useState('ALL')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [today, setToday] = useState(() => manilaDateKey())
  const [page, setPage] = useState(1)

  useEffect(() => {
    if (dateFilter !== 'TODAY') return undefined
    function syncToday() {
      const nextDay = manilaDateKey()
      if (nextDay !== today) {
        setToday(nextDay)
        setPage(1)
      }
    }
    const midnight = new Date(createdDateFilters('TODAY', '', '', today).filters.to).getTime() + 1
    const timer = window.setTimeout(syncToday, Math.max(1, midnight - Date.now()))
    window.addEventListener('focus', syncToday)
    document.addEventListener('visibilitychange', syncToday)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', syncToday)
      document.removeEventListener('visibilitychange', syncToday)
    }
  }, [dateFilter, today])

  const { filters: dateBounds, error: dateError } = createdDateFilters(dateFilter, startDate, endDate, today)
  const trimmedSearch = search.trim()
  const queryFilters = {
    ...(statusFilter ? { status: statusFilter } : {}),
    ...(typeFilter ? { type: typeFilter } : {}),
    ...(trimmedSearch.length >= 2 ? { search: trimmedSearch } : {}),
    ...dateBounds,
    sort: sortBy,
    page,
    limit: 25,
  }

  const { data, isLoading, error } = useQuery({
    enabled: !dateError,
    queryKey: onlyAssignedToMe
      ? ticketKeys.queue(queryFilters)
      : ticketKeys.list(queryFilters),
    queryFn: ({ signal }) =>
      onlyAssignedToMe
        ? fetchQueue(queryFilters, { signal })
        : fetchTickets(queryFilters, { signal }),
  })

  const tickets = dateError ? [] : data?.tickets ?? []
  const pagination = (!dateError && data?.pagination) || { page: 1, totalPages: 1, total: 0 }

  const pageTitle = onlyAssignedToMe
    ? 'My Assigned Queue'
    : isEmployee
      ? 'My Submitted Tickets'
      : 'All Service Tickets'

  function resetFilters() {
    setSearch('')
    setStatusFilter('')
    setTypeFilter('')
    setSortBy('-updatedAt')
    setDateFilter('ALL')
    setStartDate('')
    setEndDate('')
    setPage(1)
  }

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h1 className="font-semibold text-zinc-950 tracking-tight text-base">{pageTitle}</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            {dateError ? 'Choose a valid created date range.' : isLoading
              ? 'Loading service tickets…'
              : `Showing ${tickets.length} of ${pagination.total} ticket(s).`}
          </p>
        </div>

        <Link
          to={`${basePath}/submit-request`}
          className="px-3.5 py-1.5 text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg no-underline inline-flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          New Ticket
        </Link>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white border border-zinc-200 rounded-xl p-3 mb-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div className="lg:col-span-2 relative">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              aria-label="Search tickets"
              placeholder="Search"
              className="w-full h-8 pl-8 pr-2.5 text-xs bg-zinc-50 border border-zinc-200 rounded-lg focus:bg-white focus:border-zinc-900 focus:outline-none"
            />
          </div>

          <select
            aria-label="Ticket status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value)
              setPage(1)
            }}
            className="h-8 px-2.5 text-xs bg-white border border-zinc-200 rounded-lg"
          >
            {TICKET_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Ticket type"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value)
              setPage(1)
            }}
            className="h-8 px-2.5 text-xs bg-white border border-zinc-200 rounded-lg"
          >
            <option value="">Type: All</option>
            <option value="INCIDENT">Incident</option>
            <option value="REQUEST">Service Request</option>
          </select>

          <select
            aria-label="Sort tickets"
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value)
              setPage(1)
            }}
            className="h-8 px-2.5 text-xs bg-white border border-zinc-200 rounded-lg"
          >
            <option value="-updatedAt">Sort: Last Updated</option>
            <option value="-submittedAt">Sort: Newly Submitted</option>
            <option value="priority">Sort: Priority (P1–P4)</option>
            <option value="-reference">Sort: Reference</option>
          </select>
        </div>
        <div className="mt-3 flex flex-wrap items-end gap-2.5 border-t border-zinc-100 pt-3">
          <label className="flex min-w-40 flex-col gap-1 text-[11px] font-medium text-zinc-500">
            Created date
            <select
              aria-label="Created date filter"
              value={dateFilter}
              onChange={(event) => {
                const next = event.target.value
                const currentDay = manilaDateKey()
                setDateFilter(next)
                setToday(currentDay)
                if (next === 'RANGE') {
                  setStartDate(startDate || currentDay)
                  setEndDate(endDate || currentDay)
                }
                setPage(1)
              }}
              className="h-8 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs text-zinc-950"
            >
              <option value="ALL">All Dates</option>
              <option value="TODAY">Today</option>
              <option value="RANGE">Date Range</option>
            </select>
          </label>
          {dateFilter === 'RANGE' ? (
            <>
              <label className="flex flex-col gap-1 text-[11px] font-medium text-zinc-500">
                From
                <input type="date" aria-label="Created from date" value={startDate} max={endDate || undefined}
                  aria-invalid={Boolean(dateError)} aria-describedby={dateError ? 'ticket-date-error' : undefined}
                  onChange={(event) => { setStartDate(event.target.value); setPage(1) }}
                  className="h-8 min-w-0 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs text-zinc-950" />
              </label>
              <label className="flex flex-col gap-1 text-[11px] font-medium text-zinc-500">
                To
                <input type="date" aria-label="Created to date" value={endDate} min={startDate || undefined}
                  aria-invalid={Boolean(dateError)} aria-describedby={dateError ? 'ticket-date-error' : undefined}
                  onChange={(event) => { setEndDate(event.target.value); setPage(1) }}
                  className="h-8 min-w-0 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs text-zinc-950" />
              </label>
            </>
          ) : null}
          <p className="pb-1.5 text-[11px] text-zinc-500">Dates and times use Asia/Manila.</p>
        </div>
        {dateError ? <p id="ticket-date-error" role="alert" className="mt-2 text-xs text-rose-700">{dateError}</p> : null}
      </div>

      {error ? (
        <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {error.message || 'Unable to load tickets.'}
        </div>
      ) : null}

      {/* Tickets Table */}
      <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs bg-white">
            <thead>
              <tr className="bg-zinc-50 border-b border-zinc-200 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                <th className="py-2.5 px-3 text-[11px] font-medium uppercase tracking-wider text-zinc-500">Reference</th>
                <th className="py-2.5 px-3 text-[11px] font-medium uppercase tracking-wider text-zinc-500">Subject</th>
                <th className="py-2.5 px-3 text-[11px] font-medium uppercase tracking-wider text-zinc-500">Type</th>
                <th className="py-2.5 px-3 text-[11px] font-medium uppercase tracking-wider text-zinc-500">Requester</th>
                <th className="py-2.5 px-3 text-[11px] font-medium uppercase tracking-wider text-zinc-500">Department</th>
                <th className="py-2.5 px-3 text-[11px] font-medium uppercase tracking-wider text-zinc-500">Priority</th>
                <th className="py-2.5 px-3 text-[11px] font-medium uppercase tracking-wider text-zinc-500">Assignee</th>
                <th className="py-2.5 px-3 text-[11px] font-medium uppercase tracking-wider text-zinc-500">Status</th>
                <th className="py-2.5 px-3 text-[11px] font-medium uppercase tracking-wider text-zinc-500">Created</th>
                <th className="py-2.5 px-3 text-[11px] font-medium uppercase tracking-wider text-zinc-500">Last Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-zinc-500">
                    Loading tickets…
                  </td>
                </tr>
              ) : tickets.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center">
                    <div className="text-sm font-medium text-zinc-950">
                      {dateError ? 'Select a valid date range' : 'No matching tickets found'}
                    </div>
                    <p className="text-xs text-zinc-500 mt-1">
                      Adjust your search filters or submit a new support request.
                    </p>
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="mt-3 px-3 py-1.5 text-xs font-medium bg-white border border-zinc-200 rounded-lg hover:bg-zinc-50"
                    >
                      Reset Filters
                    </button>
                  </td>
                </tr>
              ) : (
                tickets.map((t) => (
                  <tr key={t.id} className="hover:bg-zinc-50/70 transition-colors">
                    <td className="py-2.5 px-3 font-semibold font-mono tabular-nums whitespace-nowrap">
                      <Link
                        to={`${basePath}/tickets/${t.id}`}
                        className="text-zinc-900 no-underline hover:underline font-mono"
                      >
                        {t.reference}
                      </Link>
                    </td>
                    <td className="py-2.5 px-3 font-medium text-zinc-950 max-w-[260px] truncate">
                      <Link
                        to={`${basePath}/tickets/${t.id}`}
                        className="text-zinc-950 no-underline hover:text-zinc-900"
                        title={t.title}
                      >
                        {t.title}
                      </Link>
                    </td>
                    <td className="py-2.5 px-3 text-zinc-500 whitespace-nowrap">
                      {t.type}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <UserProfileCell user={t.requester} />
                    </td>
                    <td className="py-2.5 px-3 text-zinc-500 whitespace-nowrap">
                      {t.requesterDepartment?.name || t.requesterDepartment?.code || '—'}
                    </td>
                    <td className="py-2.5 px-3">
                      <PriorityBadge priority={t.priority} />
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <UserProfileCell
                        user={t.assignee}
                        fallbackText="Unassigned"
                        isMuted
                      />
                    </td>
                    <td className="py-2.5 px-3">
                      <TicketStatusBadge status={t.status} />
                    </td>
                    <td className="py-2.5 px-3 text-zinc-500 font-mono tabular-nums whitespace-nowrap">
                      <TicketTimestamp value={t.submittedAt || t.createdAt} />
                    </td>
                    <td className="py-2.5 px-3 text-zinc-500 font-mono tabular-nums whitespace-nowrap">
                      <TicketTimestamp value={t.updatedAt} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {pagination.totalPages > 1 ? (
          <div className="px-4 py-2.5 border-t border-zinc-200 bg-zinc-50/60 flex items-center justify-between text-xs text-zinc-500">
            <span>
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 bg-white border border-zinc-200 rounded-md disabled:opacity-50 inline-flex items-center gap-1"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-2.5 py-1 bg-white border border-zinc-200 rounded-md disabled:opacity-50 inline-flex items-center gap-1"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  )
}
