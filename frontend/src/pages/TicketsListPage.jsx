import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Plus, Search } from 'lucide-react'
import { useAuth } from '../features/auth/useAuth.js'
import { fetchQueue, fetchTickets } from '../shared/api/ticketsApi.js'
import { ticketKeys } from '../shared/api/queryKeys.js'
import { ROLES, getRoleBasePath, normalizeRole } from '../shared/config/navigation.js'
import { PriorityBadge, TicketStatusBadge } from '../shared/components/ItsmBadges.jsx'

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
      <span className={isMuted ? 'text-[#98A2B3] italic' : 'text-[#667085]'}>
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
          className="w-6 h-6 rounded-full object-cover border border-[#E7EAF0] shrink-0"
        />
      ) : (
        <span
          aria-hidden="true"
          className="w-6 h-6 rounded-full bg-[#EFF4FF] text-[#2563EB] border border-[#D1E0FF] text-[10px] font-semibold inline-flex items-center justify-center shrink-0"
        >
          {getInitials(user.displayName)}
        </span>
      )}
      <div className="min-w-0 leading-tight">
        <div className="text-[#172033] font-medium truncate">{user.displayName}</div>
        {user.email ? (
          <div className="text-[11px] text-[#667085] truncate">{user.email}</div>
        ) : null}
      </div>
    </div>
  )
}

export default function TicketsListPage({ onlyAssignedToMe = false }) {
  const { user } = useAuth()
  const normalizedRole = normalizeRole(user?.role)
  const basePath = getRoleBasePath(normalizedRole)
  const isEmployee = normalizedRole === ROLES.EMPLOYEE

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [sortBy, setSortBy] = useState('-updatedAt')
  const [page, setPage] = useState(1)

  const trimmedSearch = search.trim()
  const queryFilters = {
    ...(statusFilter ? { status: statusFilter } : {}),
    ...(typeFilter ? { type: typeFilter } : {}),
    ...(trimmedSearch.length >= 2 ? { search: trimmedSearch } : {}),
    sort: sortBy,
    page,
    limit: 25,
  }

  const { data, isLoading, error } = useQuery({
    queryKey: onlyAssignedToMe
      ? ticketKeys.queue(queryFilters)
      : ticketKeys.list(queryFilters),
    queryFn: ({ signal }) =>
      onlyAssignedToMe
        ? fetchQueue(queryFilters, { signal })
        : fetchTickets(queryFilters, { signal }),
  })

  const tickets = data?.tickets ?? []
  const pagination = data?.pagination ?? { page: 1, totalPages: 1, total: 0 }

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
    setPage(1)
  }

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h1 className="text-lg font-semibold text-[#172033] tracking-tight">{pageTitle}</h1>
          <p className="text-xs text-[#667085] mt-0.5">
            {isLoading
              ? 'Loading service tickets…'
              : `Showing ${tickets.length} of ${pagination.total} ticket(s).`}
          </p>
        </div>

        <Link
          to={`${basePath}/submit-request`}
          className="px-3.5 py-1.5 text-xs font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-[6px] no-underline inline-flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          New Ticket
        </Link>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-3 mb-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div className="lg:col-span-2 relative">
            <Search className="w-3.5 h-3.5 text-[#98A2B3] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder="Search reference or title (min 2 chars)..."
              className="w-full h-8 pl-8 pr-2.5 text-xs bg-[#F6F8FB] border border-[#E7EAF0] rounded-[6px] focus:bg-white focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value)
              setPage(1)
            }}
            className="h-8 px-2.5 text-xs bg-white border border-[#E7EAF0] rounded-[6px]"
          >
            {TICKET_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value)
              setPage(1)
            }}
            className="h-8 px-2.5 text-xs bg-white border border-[#E7EAF0] rounded-[6px]"
          >
            <option value="">Type: All</option>
            <option value="INCIDENT">Incident</option>
            <option value="REQUEST">Service Request</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value)
              setPage(1)
            }}
            className="h-8 px-2.5 text-xs bg-white border border-[#E7EAF0] rounded-[6px]"
          >
            <option value="-updatedAt">Sort: Last Updated</option>
            <option value="-submittedAt">Sort: Newly Submitted</option>
            <option value="priority">Sort: Priority (P1–P4)</option>
            <option value="-reference">Sort: Reference</option>
          </select>
        </div>
      </div>

      {error ? (
        <div className="mb-4 p-3 rounded-[6px] bg-red-50 border border-red-200 text-xs text-red-700">
          {error.message || 'Unable to load tickets.'}
        </div>
      ) : null}

      {/* Tickets Table */}
      <div className="bg-white border border-[#E7EAF0] rounded-[7px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F6F8FB] border-b border-[#E7EAF0] text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
                <th className="py-2.5 px-3">Reference</th>
                <th className="py-2.5 px-3">Subject</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3">Requester</th>
                <th className="py-2.5 px-3">Department</th>
                <th className="py-2.5 px-3">Priority</th>
                <th className="py-2.5 px-3">Assignee</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Last Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7EAF0] text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-[#667085]">
                    Loading tickets…
                  </td>
                </tr>
              ) : tickets.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center">
                    <div className="text-sm font-medium text-[#172033]">
                      No matching tickets found
                    </div>
                    <p className="text-xs text-[#667085] mt-1">
                      Adjust your search filters or submit a new support request.
                    </p>
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="mt-3 px-3 py-1.5 text-xs font-medium bg-white border border-[#E7EAF0] rounded-[6px] hover:bg-[#F6F8FB]"
                    >
                      Reset Filters
                    </button>
                  </td>
                </tr>
              ) : (
                tickets.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/90 transition-colors">
                    <td className="py-2.5 px-3 font-semibold tabular-nums whitespace-nowrap">
                      <Link
                        to={`${basePath}/tickets/${t.id}`}
                        className="text-[#2563EB] no-underline hover:underline"
                      >
                        {t.reference}
                      </Link>
                    </td>
                    <td className="py-2.5 px-3 font-medium text-[#172033] max-w-[260px] truncate">
                      <Link
                        to={`${basePath}/tickets/${t.id}`}
                        className="text-[#172033] no-underline hover:text-[#2563EB]"
                        title={t.title}
                      >
                        {t.title}
                      </Link>
                    </td>
                    <td className="py-2.5 px-3 text-[#667085] whitespace-nowrap">
                      {t.type}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <UserProfileCell user={t.requester} />
                    </td>
                    <td className="py-2.5 px-3 text-[#667085] whitespace-nowrap">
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
                    <td className="py-2.5 px-3 text-[#667085] tabular-nums whitespace-nowrap">
                      {t.updatedAt ? new Date(t.updatedAt).toLocaleString() : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {pagination.totalPages > 1 ? (
          <div className="px-4 py-2.5 border-t border-[#E7EAF0] bg-[#F6F8FB]/60 flex items-center justify-between text-xs text-[#667085]">
            <span>
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 bg-white border border-[#E7EAF0] rounded-[5px] disabled:opacity-50 inline-flex items-center gap-1"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-2.5 py-1 bg-white border border-[#E7EAF0] rounded-[5px] disabled:opacity-50 inline-flex items-center gap-1"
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