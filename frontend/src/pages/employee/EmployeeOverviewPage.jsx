import { Link } from 'react-router-dom'
import {
  CheckCircle2,
  Clock,
  FilePlus2,
  HardDrive,
  Laptop,
  MessageSquare,
  Plus,
  Ticket,
  Wrench,
} from 'lucide-react'
import { useAuth } from '../../features/auth/useAuth.js'
import {
  AssetStatusBadge,
  ConditionBadge,
  PriorityBadge,
  TicketStatusBadge,
} from '../../shared/components/ItsmBadges.jsx'
import { MOCK_ASSETS, MOCK_EMPLOYEES, MOCK_TICKETS } from '../../shared/data/mockItsmData.js'

export default function EmployeeOverviewPage() {
  const { user } = useAuth()
  const displayName = user?.displayName || user?.name || 'Employee'

  // Match tickets submitted by the signed-in employee, or fall back to sample personal tickets
  const matchedTickets = MOCK_TICKETS.filter(
    (t) => t.requesterName?.toLowerCase() === displayName.toLowerCase()
  )
  const myTickets = matchedTickets.length > 0 ? matchedTickets : MOCK_TICKETS.slice(0, 3)

  const openCount = myTickets.filter(
    (t) => t.status === 'Open' || t.status === 'In Progress' || t.status === 'Pending'
  ).length
  const resolvedCount = myTickets.filter(
    (t) => t.status === 'Resolved' || t.status === 'Closed'
  ).length

  // Match hardware assigned to the signed-in employee
  const matchedEmp = MOCK_EMPLOYEES.find(
    (e) => e.name.toLowerCase() === displayName.toLowerCase()
  )
  const myAssets = matchedEmp
    ? MOCK_ASSETS.filter((a) => a.assignedToId === matchedEmp.id)
    : MOCK_ASSETS.slice(0, 2)

  return (
    <div>
      {/* 1. Header & Self-Service Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-lg font-semibold text-[#172033] tracking-tight">
            Employee IT Support Portal
          </h1>
          <p className="text-xs text-[#667085] mt-0.5">
            Welcome back, {displayName}. Track your IT support tickets, view responses, and manage your assigned devices.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/employee/assigned-assets"
            className="px-3 py-1.5 text-xs font-medium bg-white border border-[#E7EAF0] rounded-[6px] text-[#172033] hover:bg-slate-50 no-underline inline-flex items-center gap-1.5 transition-colors"
          >
            <Laptop className="w-3.5 h-3.5 text-[#667085]" />
            Assigned Assets
          </Link>

          <Link
            to="/employee/submit-request"
            className="px-3.5 py-1.5 text-xs font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-[6px] no-underline inline-flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Submit a Request
          </Link>
        </div>
      </div>

      {/* 2. Personal KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-5">
        <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4">
          <div className="flex items-center justify-between text-xs text-[#667085] font-medium">
            <span>Total Requests</span>
            <Ticket className="w-4 h-4 text-[#98A2B3]" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold text-[#172033] tabular-nums">
              {myTickets.length}
            </span>
            <span className="text-[11px] text-[#667085]">All time</span>
          </div>
        </div>

        <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4">
          <div className="flex items-center justify-between text-xs text-[#667085] font-medium">
            <span>Active / Open</span>
            <Clock className="w-4 h-4 text-[#2563EB]" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold text-[#172033] tabular-nums">
              {openCount}
            </span>
            <span className="text-[11px] font-medium text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
              In queue
            </span>
          </div>
        </div>

        <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4">
          <div className="flex items-center justify-between text-xs text-[#667085] font-medium">
            <span>Resolved</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold text-[#172033] tabular-nums">
              {resolvedCount}
            </span>
            <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
              Completed
            </span>
          </div>
        </div>

        <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4">
          <div className="flex items-center justify-between text-xs text-[#667085] font-medium">
            <span>Assigned Hardware</span>
            <HardDrive className="w-4 h-4 text-[#98A2B3]" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold text-[#172033] tabular-nums">
              {myAssets.length}
            </span>
            <span className="text-[11px] text-[#667085]">Active custody</span>
          </div>
        </div>
      </div>

      {/* 3. Self-Service Quick Shortcuts */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mb-5">
        <Link
          to="/employee/submit-request?category=Hardware"
          className="bg-white border border-[#E7EAF0] hover:border-[#2563EB] rounded-[7px] p-3.5 no-underline flex items-center gap-3 transition-colors group"
        >
          <div className="w-8 h-8 rounded-[6px] bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0">
            <Laptop className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-semibold text-[#172033] group-hover:text-[#2563EB]">
              Report Hardware Issue
            </div>
            <div className="text-[11px] text-[#667085]">
              Laptop, monitor, dock, or peripheral repair
            </div>
          </div>
        </Link>

        <Link
          to="/employee/submit-request?category=Access%20%26%20Permissions"
          className="bg-white border border-[#E7EAF0] hover:border-[#2563EB] rounded-[7px] p-3.5 no-underline flex items-center gap-3 transition-colors group"
        >
          <div className="w-8 h-8 rounded-[6px] bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <FilePlus2 className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-semibold text-[#172033] group-hover:text-[#2563EB]">
              Request Software / Access
            </div>
            <div className="text-[11px] text-[#667085]">
              SSO permissions, licenses, or VPN provisioning
            </div>
          </div>
        </Link>

        <Link
          to="/employee/tickets"
          className="bg-white border border-[#E7EAF0] hover:border-[#2563EB] rounded-[7px] p-3.5 no-underline flex items-center gap-3 transition-colors group"
        >
          <div className="w-8 h-8 rounded-[6px] bg-slate-100 text-[#172033] flex items-center justify-center shrink-0">
            <MessageSquare className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-semibold text-[#172033] group-hover:text-[#2563EB]">
              View Ticket Updates
            </div>
            <div className="text-[11px] text-[#667085]">
              Reply to IT technicians on active requests
            </div>
          </div>
        </Link>
      </div>

      {/* 4. My Recent Tickets & My Assigned Hardware */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* My Recent Tickets Table */}
        <div className="xl:col-span-2 bg-white border border-[#E7EAF0] rounded-[7px] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E7EAF0] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#172033]">
              My Recent Support Requests
            </h2>
            <Link
              to="/employee/tickets"
              className="text-xs font-medium text-[#2563EB] no-underline hover:underline"
            >
              View all my tickets
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F6F8FB] border-b border-[#E7EAF0] text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
                  <th className="py-2.5 px-3">ID</th>
                  <th className="py-2.5 px-3">Subject</th>
                  <th className="py-2.5 px-3">Assigned Tech</th>
                  <th className="py-2.5 px-3">Priority</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7EAF0] text-xs">
                {myTickets.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/90 transition-colors">
                    <td className="py-2.5 px-3 font-semibold tabular-nums whitespace-nowrap">
                      <Link
                        to={`/employee/tickets/${t.id}`}
                        className="text-[#2563EB] no-underline hover:underline"
                      >
                        {t.id}
                      </Link>
                    </td>
                    <td className="py-2.5 px-3 font-medium text-[#172033] max-w-[230px] truncate">
                      <Link
                        to={`/employee/tickets/${t.id}`}
                        className="text-[#172033] no-underline hover:text-[#2563EB]"
                      >
                        {t.subject}
                      </Link>
                    </td>
                    <td className="py-2.5 px-3 text-[#667085] whitespace-nowrap">
                      {t.assignedTo || 'Awaiting triage'}
                    </td>
                    <td className="py-2.5 px-3">
                      <PriorityBadge priority={t.priority} />
                    </td>
                    <td className="py-2.5 px-3">
                      <TicketStatusBadge status={t.status} />
                    </td>
                    <td className="py-2.5 px-3 text-[#667085] tabular-nums whitespace-nowrap">
                      {t.updatedAt}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* My Assigned Hardware Card */}
        <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-[#172033]">
                My Assigned Hardware
              </h2>
              <Link
                to="/employee/assigned-assets"
                className="text-xs font-medium text-[#2563EB] no-underline hover:underline"
              >
                Details
              </Link>
            </div>

            <div className="space-y-3">
              {myAssets.map((asset) => (
                <div
                  key={asset.tag}
                  className="p-3 rounded-[6px] bg-[#F6F8FB] border border-[#E7EAF0]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#2563EB] tabular-nums">
                      {asset.tag}
                    </span>
                    <div className="flex items-center gap-1">
                      <ConditionBadge condition={asset.condition} />
                      <AssetStatusBadge status={asset.status} />
                    </div>
                  </div>
                  <div className="text-xs font-semibold text-[#172033] mt-1">
                    {asset.name}
                  </div>
                  <div className="text-[11px] font-mono text-[#667085] mt-0.5">
                    S/N: {asset.serial}
                  </div>
                  <Link
                    to={`/employee/submit-request?category=Hardware&asset=${asset.tag}&subject=${encodeURIComponent(`Hardware issue with ${asset.name} (${asset.tag})`)}`}
                    className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-[#2563EB] no-underline hover:underline"
                  >
                    <Wrench className="w-3 h-3" />
                    Report issue with this device
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}