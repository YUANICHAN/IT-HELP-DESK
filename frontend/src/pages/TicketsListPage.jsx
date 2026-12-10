import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Search } from 'lucide-react'
import { useAuth } from '../features/auth/useAuth.js'
import { ROLES, getRoleBasePath, normalizeRole } from '../shared/config/navigation.js'
import { PriorityBadge, TicketStatusBadge } from '../shared/components/ItsmBadges.jsx'
import { MOCK_TICKETS } from '../shared/data/mockItsmData.js'

const PRIORITY_RANK = { Critical: 4, High: 3, Medium: 2, Low: 1 }

export default function TicketsListPage({ onlyAssignedToMe = false }) {
  const { user } = useAuth()
  const normalizedRole = normalizeRole(user?.role)
  const basePath = getRoleBasePath(normalizedRole)
  const isEmployee = normalizedRole === ROLES.EMPLOYEE
  const canBulkEdit = !isEmployee

  const [tickets, setTickets] = useState(MOCK_TICKETS)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [priorityFilter, setPriorityFilter] = useState('All')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [sortBy, setSortBy] = useState('updated_desc')
  const [selectedIds, setSelectedIds] = useState([])

  const pageTitle = onlyAssignedToMe
    ? 'My Assigned Tickets'
    : isEmployee
      ? 'My Submitted Tickets'
      : 'All Service Tickets'

  const filteredTickets = useMemo(() => {
    let list = [...tickets]

    if (isEmployee && user?.name) {
      list = list.filter((t) => t.requesterName === user.name)
    } else if (onlyAssignedToMe && user?.name) {
      list = list.filter((t) => t.assignedTo === user.name)
    }

    if (search.trim()) {
      const q = search.toLowerCase()
      list = list.filter(
        (t) =>
          t.id.toLowerCase().includes(q) ||
          t.subject.toLowerCase().includes(q) ||
          t.requesterName.toLowerCase().includes(q)
      )
    }
    if (statusFilter !== 'All') list = list.filter((t) => t.status === statusFilter)
    if (priorityFilter !== 'All') list = list.filter((t) => t.priority === priorityFilter)
    if (categoryFilter !== 'All') list = list.filter((t) => t.category === categoryFilter)

    if (sortBy === 'priority_desc') {
      list.sort((a, b) => PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority])
    } else if (sortBy === 'created_desc') {
      list.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    } else {
      list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    }

    return list
  }, [tickets, isEmployee, onlyAssignedToMe, user?.name, search, statusFilter, priorityFilter, categoryFilter, sortBy])

  function toggleSingle(id, checked) {
    setSelectedIds((prev) =>
      checked ? (prev.includes(id) ? prev : [...prev, id]) : prev.filter((item) => item !== id)
    )
  }

  function toggleAll(checked) {
    setSelectedIds(checked ? filteredTickets.map((t) => t.id) : [])
  }

  function handleBulkStatus(newStatus) {
    setTickets((prev) =>
      prev.map((t) => (selectedIds.includes(t.id) ? { ...t, status: newStatus } : t))
    )
    setSelectedIds([])
  }

  function resetFilters() {
    setSearch('')
    setStatusFilter('All')
    setPriorityFilter('All')
    setCategoryFilter('All')
    setSortBy('updated_desc')
  }

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h1 className="text-lg font-semibold text-[#172033] tracking-tight">{pageTitle}</h1>
          <p className="text-xs text-[#667085] mt-0.5">
            {onlyAssignedToMe
              ? `Focused support queue assigned directly to ${user?.name || 'you'} (${filteredTickets.length} tickets).`
              : `Showing ${filteredTickets.length} service desk tickets.`}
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

      {/* Filter & Bulk Action Toolbar */}
      <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-3 mb-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <div className="lg:col-span-2 relative">
            <Search className="w-3.5 h-3.5 text-[#98A2B3] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID, subject, or requester..."
              className="w-full h-8 pl-8 pr-2.5 text-xs bg-[#F6F8FB] border border-[#E7EAF0] rounded-[6px] focus:bg-white focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-8 px-2.5 text-xs bg-white border border-[#E7EAF0] rounded-[6px]"
          >
            <option value="All">Status: All</option>
            {['Open', 'In Progress', 'Pending', 'Resolved', 'Closed'].map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="h-8 px-2.5 text-xs bg-white border border-[#E7EAF0] rounded-[6px]"
          >
            <option value="All">Priority: All</option>
            {['Critical', 'High', 'Medium', 'Low'].map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-8 px-2.5 text-xs bg-white border border-[#E7EAF0] rounded-[6px]"
          >
            <option value="All">Category: All</option>
            {['Hardware', 'Software', 'Network & VPN', 'Access & Permissions', 'Security'].map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="h-8 px-2.5 text-xs bg-white border border-[#E7EAF0] rounded-[6px]"
          >
            <option value="updated_desc">Sort: Last Updated</option>
            <option value="priority_desc">Sort: Highest Priority</option>
            <option value="created_desc">Sort: Newly Submitted</option>
          </select>
        </div>

        {canBulkEdit && selectedIds.length > 0 ? (
          <div className="pt-2.5 border-t border-[#E7EAF0] flex flex-wrap items-center justify-between gap-2 bg-blue-50/60 -mx-3 -mb-3 px-3 py-2 rounded-b-[7px]">
            <span className="text-xs font-semibold text-[#2563EB]">
              {selectedIds.length} ticket(s) selected
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleBulkStatus('In Progress')}
                className="px-2.5 py-1 text-xs font-medium bg-white border border-[#E7EAF0] rounded text-[#172033] hover:bg-slate-50"
              >
                Mark In Progress
              </button>
              <button
                type="button"
                onClick={() => handleBulkStatus('Resolved')}
                className="px-2.5 py-1 text-xs font-medium bg-emerald-600 text-white rounded hover:bg-emerald-700"
              >
                Mark Resolved
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="px-2 py-1 text-xs text-[#667085] hover:text-[#172033]"
              >
                Clear
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Tickets Table */}
      <div className="bg-white border border-[#E7EAF0] rounded-[7px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F6F8FB] border-b border-[#E7EAF0] text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
                {canBulkEdit ? (
                  <th className="py-2.5 px-3 w-8">
                    <input
                      type="checkbox"
                      checked={
                        filteredTickets.length > 0 &&
                        filteredTickets.every((t) => selectedIds.includes(t.id))
                      }
                      onChange={(e) => toggleAll(e.target.checked)}
                    />
                  </th>
                ) : null}
                <th className="py-2.5 px-3">Ticket ID</th>
                <th className="py-2.5 px-3">Subject</th>
                <th className="py-2.5 px-3">Requester</th>
                <th className="py-2.5 px-3">Department</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3">Priority</th>
                <th className="py-2.5 px-3">Assigned IT Staff</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Last Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7EAF0] text-xs">
              {filteredTickets.length === 0 ? (
                <tr>
                  <td colSpan={canBulkEdit ? 10 : 9} className="py-10 text-center">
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
                filteredTickets.map((t) => {
                  const checked = selectedIds.includes(t.id)
                  return (
                    <tr
                      key={t.id}
                      className={`hover:bg-slate-50/90 transition-colors ${checked ? 'bg-blue-50/30' : ''}`}
                    >
                      {canBulkEdit ? (
                        <td className="py-2.5 px-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => toggleSingle(t.id, e.target.checked)}
                          />
                        </td>
                      ) : null}
                      <td className="py-2.5 px-3 font-semibold tabular-nums whitespace-nowrap">
                        <Link
                          to={`${basePath}/tickets/${t.id}`}
                          className="text-[#2563EB] no-underline hover:underline"
                        >
                          {t.id}
                        </Link>
                      </td>
                      <td className="py-2.5 px-3 font-medium text-[#172033] max-w-[240px] truncate">
                        <Link
                          to={`${basePath}/tickets/${t.id}`}
                          className="text-[#172033] no-underline hover:text-[#2563EB]"
                          title={t.subject}
                        >
                          {t.subject}
                        </Link>
                      </td>
                      <td className="py-2.5 px-3 text-[#172033] whitespace-nowrap">
                        {t.requesterName}
                      </td>
                      <td className="py-2.5 px-3 text-[#667085] whitespace-nowrap">
                        {t.department}
                      </td>
                      <td className="py-2.5 px-3 text-[#667085] whitespace-nowrap">
                        {t.category}
                      </td>
                      <td className="py-2.5 px-3">
                        <PriorityBadge priority={t.priority} />
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {t.assignedTo ? (
                          <span className="text-[#172033] font-medium">{t.assignedTo}</span>
                        ) : (
                          <span className="text-[#98A2B3] italic">Unassigned</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <TicketStatusBadge status={t.status} />
                      </td>
                      <td className="py-2.5 px-3 text-[#667085] tabular-nums whitespace-nowrap">
                        {t.updatedAt}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}