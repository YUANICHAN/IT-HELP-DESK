import { Link } from 'react-router-dom'
import {
  CheckCircle2,
  Clock,
  Inbox,
  Laptop,
  Plus,
  Wrench,
} from 'lucide-react'
import { useAuth } from '../../features/auth/useAuth.js'
import { PriorityBadge, TicketStatusBadge } from '../../shared/components/ItsmBadges.jsx'
import { MOCK_ASSETS, MOCK_MAINTENANCE, MOCK_TICKETS } from '../../shared/data/mockItsmData.js'

const WORKLOAD_TREND = [
  { day: 'Dec 3', assigned: 4, resolved: 3 },
  { day: 'Dec 4', assigned: 5, resolved: 5 },
  { day: 'Dec 5', assigned: 3, resolved: 4 },
  { day: 'Dec 6', assigned: 6, resolved: 5 },
  { day: 'Dec 7', assigned: 2, resolved: 2 },
  { day: 'Dec 8', assigned: 5, resolved: 4 },
  { day: 'Dec 9', assigned: 6, resolved: 5 },
]

export default function TechnicianOverviewPage() {
  const { user } = useAuth()
  const displayName = user?.displayName || user?.name || 'Technician'

  // Match tickets assigned to the signed-in technician, or fall back to sample assigned tickets
  const matchedTickets = MOCK_TICKETS.filter(
    (t) => t.assignedTo?.toLowerCase() === displayName.toLowerCase()
  )
  const myQueue = matchedTickets.length > 0 ? matchedTickets : MOCK_TICKETS.slice(0, 4)

  const activeAssigned = myQueue.filter(
    (t) => t.status !== 'Resolved' && t.status !== 'Closed'
  )
  const highPriorityCount = activeAssigned.filter(
    (t) => t.priority === 'Critical' || t.priority === 'High'
  ).length
  const unassignedCount = MOCK_TICKETS.filter((t) => !t.assignedTo).length || 1
  const activeMaintenance = MOCK_MAINTENANCE.filter((m) => m.status === 'In Progress')
  const stockReadyCount = MOCK_ASSETS.filter((a) => a.status === 'In Stock').length

  const maxTrend = 8

  return (
    <div>
      {/* 1. Header & Technician Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-lg font-semibold text-[#172033] tracking-tight">
            Technician Dispatch Overview
          </h1>
          <p className="text-xs text-[#667085] mt-0.5">
            Welcome back, {displayName}. Your active support queue, SLA deadlines, and bench maintenance tasks.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/technician/maintenance"
            className="px-3 py-1.5 text-xs font-medium bg-white border border-[#E7EAF0] rounded-[6px] text-[#172033] hover:bg-slate-50 no-underline inline-flex items-center gap-1.5 transition-colors"
          >
            <Wrench className="w-3.5 h-3.5 text-[#667085]" />
            Maintenance Bench
          </Link>

          <Link
            to="/technician/my-tickets"
            className="px-3.5 py-1.5 text-xs font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-[6px] no-underline inline-flex items-center gap-1.5 transition-colors"
          >
            <Inbox className="w-3.5 h-3.5" />
            My Assigned Queue
          </Link>
        </div>
      </div>

      {/* 2. Technician KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-5">
        <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4">
          <div className="flex items-center justify-between text-xs text-[#667085] font-medium">
            <span>My Open Queue</span>
            <Inbox className="w-4 h-4 text-[#2563EB]" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold text-[#172033] tabular-nums">
              {activeAssigned.length}
            </span>
            <span className="text-[11px] font-medium text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">
              {highPriorityCount} high/critical
            </span>
          </div>
        </div>

        <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4">
          <div className="flex items-center justify-between text-xs text-[#667085] font-medium">
            <span>Unassigned Triage</span>
            <Clock className="w-4 h-4 text-[#98A2B3]" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold text-[#172033] tabular-nums">
              {unassignedCount}
            </span>
            <Link
              to="/technician/tickets"
              className="text-[11px] font-medium text-[#2563EB] no-underline hover:underline"
            >
              Claim from queue
            </Link>
          </div>
        </div>

        <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4">
          <div className="flex items-center justify-between text-xs text-[#667085] font-medium">
            <span>Resolved This Week</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold text-[#172033] tabular-nums">14</span>
            <span className="text-[11px] font-medium text-[#667085]">Avg 2.6h MTTR</span>
          </div>
        </div>

        <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4">
          <div className="flex items-center justify-between text-xs text-[#667085] font-medium">
            <span>Bench / Stock Units</span>
            <Laptop className="w-4 h-4 text-[#98A2B3]" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold text-[#172033] tabular-nums">
              {activeMaintenance.length}
            </span>
            <span className="text-[11px] font-medium text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
              {stockReadyCount} loaners ready
            </span>
          </div>
        </div>
      </div>

      {/* 3. Resolution Throughput & Repair Bench */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-5">
        {/* Daily Throughput Chart */}
        <div className="lg:col-span-2 bg-white border border-[#E7EAF0] rounded-[7px] p-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-[#172033]">
                Daily Ticket Throughput (7 Days)
              </h2>
              <p className="text-xs text-[#667085]">
                Assigned dispatches vs. completed resolutions
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="flex items-center gap-1.5 text-[#667085]">
                <span className="w-2.5 h-2.5 rounded-[2px] bg-[#2563EB]" />
                Dispatched
              </span>
              <span className="flex items-center gap-1.5 text-[#667085]">
                <span className="w-2.5 h-2.5 rounded-[2px] bg-emerald-500" />
                Resolved
              </span>
            </div>
          </div>

          <div className="h-40 flex items-end justify-between gap-2 sm:gap-4 pt-4 px-2 border-b border-[#E7EAF0]">
            {WORKLOAD_TREND.map((d) => {
              const hAssigned = Math.round((d.assigned / maxTrend) * 100)
              const hResolved = Math.round((d.resolved / maxTrend) * 100)
              return (
                <div
                  key={d.day}
                  className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end"
                >
                  <div className="w-full max-w-[36px] flex items-end justify-center gap-1 h-32">
                    <div
                      style={{ height: `${hAssigned}%` }}
                      className="w-1/2 bg-[#2563EB] rounded-t-[3px]"
                      title={`Dispatched: ${d.assigned}`}
                    />
                    <div
                      style={{ height: `${hResolved}%` }}
                      className="w-1/2 bg-emerald-500 rounded-t-[3px]"
                      title={`Resolved: ${d.resolved}`}
                    />
                  </div>
                </div>
              )
            })}
          </div>

          <div className="flex items-center justify-between gap-2 sm:gap-4 px-2 pt-2">
            {WORKLOAD_TREND.map((d) => (
              <div
                key={d.day}
                className="flex-1 text-center text-[11px] text-[#667085] tabular-nums"
              >
                {d.day}
              </div>
            ))}
          </div>
        </div>

        {/* Active Hardware Repairs / RMA Bench */}
        <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-[#172033]">
                Active Repair &amp; RMA Bench
              </h2>
              <Link
                to="/technician/maintenance"
                className="text-xs font-medium text-[#2563EB] no-underline hover:underline"
              >
                All logs
              </Link>
            </div>

            <div className="space-y-3 text-xs">
              {MOCK_MAINTENANCE.slice(0, 3).map((rec) => (
                <div
                  key={rec.id}
                  className="p-2.5 rounded-[6px] bg-[#F6F8FB] border border-[#E7EAF0]"
                >
                  <div className="flex items-center justify-between">
                    <Link
                      to={`/technician/assets/${rec.assetTag}`}
                      className="font-bold text-[#2563EB] tabular-nums no-underline hover:underline"
                    >
                      {rec.assetTag}
                    </Link>
                    <span
                      className={`px-1.5 py-0.2 rounded text-[10px] font-medium border ${
                        rec.status === 'In Progress'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      }`}
                    >
                      {rec.status}
                    </span>
                  </div>
                  <p className="text-[#172033] font-medium mt-1 line-clamp-1">
                    {rec.issue}
                  </p>
                  <div className="text-[11px] text-[#667085] mt-0.5 tabular-nums">
                    {rec.id} &bull; {rec.date}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <Link
            to="/technician/submit-request"
            className="mt-4 w-full py-1.5 text-xs font-medium bg-white border border-[#E7EAF0] hover:bg-slate-50 text-[#172033] rounded-[6px] no-underline inline-flex items-center justify-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5 text-[#667085]" />
            Log Internal Ops Ticket
          </Link>
        </div>
      </div>

      {/* 4. Priority Tickets Requiring Action */}
      <div className="bg-white border border-[#E7EAF0] rounded-[7px] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E7EAF0] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#172033]">
            Priority Tickets Requiring Action
          </h2>
          <Link
            to="/technician/my-tickets"
            className="text-xs font-medium text-[#2563EB] no-underline hover:underline"
          >
            Open full queue
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F6F8FB] border-b border-[#E7EAF0] text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
                <th className="py-2.5 px-3">ID</th>
                <th className="py-2.5 px-3">Subject</th>
                <th className="py-2.5 px-3">Requester</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3">Priority</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">SLA Target</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7EAF0] text-xs">
              {myQueue.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50/90 transition-colors">
                  <td className="py-2.5 px-3 font-semibold tabular-nums whitespace-nowrap">
                    <Link
                      to={`/technician/tickets/${t.id}`}
                      className="text-[#2563EB] no-underline hover:underline"
                    >
                      {t.id}
                    </Link>
                  </td>
                  <td className="py-2.5 px-3 font-medium text-[#172033] max-w-[260px] truncate">
                    <Link
                      to={`/technician/tickets/${t.id}`}
                      className="text-[#172033] no-underline hover:text-[#2563EB]"
                    >
                      {t.subject}
                    </Link>
                  </td>
                  <td className="py-2.5 px-3 text-[#667085] whitespace-nowrap">
                    {t.requesterName}
                  </td>
                  <td className="py-2.5 px-3 text-[#667085] whitespace-nowrap">
                    {t.category}
                  </td>
                  <td className="py-2.5 px-3">
                    <PriorityBadge priority={t.priority} />
                  </td>
                  <td className="py-2.5 px-3">
                    <TicketStatusBadge status={t.status} />
                  </td>
                  <td className="py-2.5 px-3 text-amber-700 font-medium tabular-nums whitespace-nowrap">
                    {t.slaDue}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}