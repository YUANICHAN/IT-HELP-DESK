import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Inbox,
  Plus,
  Wrench,
} from 'lucide-react'
import { useAuth } from '../../features/auth/useAuth.js'
import { hasAnyCapability } from '../../shared/config/navigation.js'
import { fetchDashboard } from '../../shared/api/dashboardApi.js'
import { dashboardKeys } from '../../shared/api/queryKeys.js'
import { PriorityBadge, TicketStatusBadge } from '../../shared/components/ItsmBadges.jsx'

export default function TechnicianOverviewPage() {
  const { user, identity } = useAuth()
  const canViewTicketQueues = hasAnyCapability(
    identity?.permissions,
    ['support', 'ticket_triage', 'department_supervise'],
  )
  const canClaimTickets = hasAnyCapability(identity?.permissions, ['support'])
  const canManageAssets = hasAnyCapability(
    identity?.permissions,
    ['asset_manage'],
    user?.departmentId,
  )
  const displayName = user?.displayName || user?.name || 'Technician'

  const { data: dashboard, isLoading, error } = useQuery({
    queryKey: dashboardKeys.detail({}),
    queryFn: ({ signal }) => fetchDashboard({}, { signal }),
  })

  const tech = dashboard?.sections?.technician
  const personal = dashboard?.sections?.personal
  const triage = dashboard?.sections?.triage

  const assignedActive = tech?.assignedActive ?? 0
  const eligibleUnassigned = tech?.eligibleUnassigned ?? 0
  const resolvedInPeriod = tech?.resolvedByMeInPeriod ?? 0
  const assignedWork = tech?.assignedWork ?? []
  const overdueIndicators = tech?.serviceIndicators
  const assignedEquipment = personal?.assignedEquipment ?? []
  const workloadDistribution = triage?.workloadDistribution ?? []

  return (
    <div>
      {/* 1. Header & Technician Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-lg font-semibold text-[#172033] tracking-tight">
            Technician Dispatch Overview
          </h1>
          <p className="text-xs text-[#667085] mt-0.5">
            Welcome back, {displayName}. Live queue counts, SLA due dates, and assigned workload.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {canManageAssets ? <Link
            to="/technician/maintenance"
            className="px-3 py-1.5 text-xs font-medium bg-white border border-[#E7EAF0] rounded-[6px] text-[#172033] hover:bg-slate-50 no-underline inline-flex items-center gap-1.5 transition-colors"
          >
            <Wrench className="w-3.5 h-3.5 text-[#667085]" />
            Maintenance Bench
          </Link> : null}

          {canClaimTickets ? <Link
            to="/technician/my-tickets"
            className="px-3.5 py-1.5 text-xs font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-[6px] no-underline inline-flex items-center gap-1.5 transition-colors"
          >
            <Inbox className="w-3.5 h-3.5" />
            My Assigned Queue
          </Link> : null}
        </div>
      </div>

      {error ? (
        <div className="mb-4 p-3 rounded-[6px] bg-red-50 border border-red-200 text-xs text-red-700">
          {error.message || 'Unable to load technician dashboard metrics.'}
        </div>
      ) : null}

      {/* 2. Technician KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-5">
        <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4">
          <div className="flex items-center justify-between text-xs text-[#667085] font-medium">
            <span>My Open Queue</span>
            <Inbox className="w-4 h-4 text-[#2563EB]" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold text-[#172033] tabular-nums">
              {isLoading ? '—' : assignedActive}
            </span>
            <span className="text-[11px] text-[#667085]">Active assigned</span>
          </div>
        </div>

        <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4">
          <div className="flex items-center justify-between text-xs text-[#667085] font-medium">
            <span>Eligible Unassigned</span>
            <Clock className="w-4 h-4 text-[#98A2B3]" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold text-[#172033] tabular-nums">
              {isLoading ? '—' : eligibleUnassigned}
            </span>
            {canClaimTickets ? <Link
              to="/technician/tickets"
              className="text-[11px] font-medium text-[#2563EB] no-underline hover:underline"
            >
              Claim from queue
            </Link> : null}
          </div>
        </div>

        <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4">
          <div className="flex items-center justify-between text-xs text-[#667085] font-medium">
            <span>Resolved in Period</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold text-[#172033] tabular-nums">
              {isLoading ? '—' : resolvedInPeriod}
            </span>
            <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
              Completed
            </span>
          </div>
        </div>

        <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4">
          <div className="flex items-center justify-between text-xs text-[#667085] font-medium">
            <span>Overdue / At-Risk</span>
            <AlertTriangle className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold text-[#172033] tabular-nums">
              {isLoading ? '—' : (overdueIndicators?.resolutionBreached ?? 0)}
            </span>
            <span className="text-[11px] font-medium text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">
              {overdueIndicators?.responseBreached ?? 0} resp overdue
            </span>
          </div>
        </div>
      </div>

      {/* 3. Team Workload & My Assigned Equipment */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-5">
        <div className="lg:col-span-2 bg-white border border-[#E7EAF0] rounded-[7px] p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-semibold text-[#172033]">
                Support Queue Workload Distribution
              </h2>
              <p className="text-xs text-[#667085]">
                Active open tickets grouped by assigned technician
              </p>
            </div>
          </div>

          {isLoading ? (
            <div className="py-8 text-xs text-[#667085]">Loading workload distribution...</div>
          ) : workloadDistribution.length === 0 ? (
            <div className="py-8 text-xs text-[#667085]">
              No active queue distribution data available for your current permissions.
            </div>
          ) : (
            <div className="space-y-3 mt-2">
              {workloadDistribution.map((row) => {
                const maxCount = Math.max(...workloadDistribution.map((w) => w.activeTickets), 1)
                const pct = Math.round((row.activeTickets / maxCount) * 100)
                return (
                  <div key={row.assigneeId || 'unassigned'} className="text-xs">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-medium text-[#172033]">{row.displayName}</span>
                      <span className="text-[#667085] tabular-nums">
                        {row.activeTickets} open
                      </span>
                    </div>
                    <div className="w-full h-2 bg-[#F6F8FB] rounded-full overflow-hidden border border-[#E7EAF0]">
                      <div
                        style={{ width: `${pct}%` }}
                        className="h-full bg-[#2563EB] rounded-full"
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* My Assigned Equipment */}
        <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-[#172033]">
                My Issued Workstation Gear
              </h2>
              <Link
                to="/technician/assigned-assets"
                className="text-xs font-medium text-[#2563EB] no-underline hover:underline"
              >
                View all
              </Link>
            </div>

            {isLoading ? (
              <div className="text-xs text-[#667085]">Loading assigned equipment...</div>
            ) : assignedEquipment.length === 0 ? (
              <div className="text-xs text-[#667085]">
                No hardware currently assigned to your account.
              </div>
            ) : (
              <div className="space-y-2.5 text-xs">
                {assignedEquipment.slice(0, 3).map((asset) => (
                  <div
                    key={asset.assetId}
                    className="p-2.5 rounded-[6px] bg-[#F6F8FB] border border-[#E7EAF0]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#2563EB] tabular-nums">
                        {asset.assetTag}
                      </span>
                      <span className="text-[11px] text-[#667085]">{asset.status}</span>
                    </div>
                    <p className="text-[#172033] font-medium mt-1">
                      {asset.model || asset.category}
                    </p>
                  </div>
                ))}
              </div>
            )}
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
          {canClaimTickets ? <Link
            to="/technician/my-tickets"
            className="text-xs font-medium text-[#2563EB] no-underline hover:underline"
          >
            Open full queue
          </Link> : null}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F6F8FB] border-b border-[#E7EAF0] text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
                <th className="py-2.5 px-3">Reference</th>
                <th className="py-2.5 px-3">Subject</th>
                <th className="py-2.5 px-3">Priority</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Response Due</th>
                <th className="py-2.5 px-3">Resolution Due</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7EAF0] text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-6 px-3 text-center text-[#667085]">
                    Loading assigned tickets...
                  </td>
                </tr>
              ) : assignedWork.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 px-3 text-center text-[#667085]">
                    No open tickets currently assigned to you.
                  </td>
                </tr>
              ) : (
                assignedWork.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/90 transition-colors">
                    <td className="py-2.5 px-3 font-semibold tabular-nums whitespace-nowrap">
                      {canViewTicketQueues ? <Link
                        to={`/technician/tickets/${t.id}`}
                        className="text-[#2563EB] no-underline hover:underline"
                      >
                        {t.reference}
                      </Link> : <span>{t.reference}</span>}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-[#172033] max-w-[260px] truncate">
                      {canViewTicketQueues ? <Link
                        to={`/technician/tickets/${t.id}`}
                        className="text-[#172033] no-underline hover:text-[#2563EB]"
                      >
                        {t.title}
                      </Link> : <span>{t.title}</span>}
                    </td>
                    <td className="py-2.5 px-3">
                      <PriorityBadge priority={t.priority} />
                    </td>
                    <td className="py-2.5 px-3">
                      <TicketStatusBadge status={t.status} />
                    </td>
                    <td className="py-2.5 px-3 text-[#667085] tabular-nums whitespace-nowrap">
                      {t.responseDueAt ? new Date(t.responseDueAt).toLocaleString() : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-amber-700 font-medium tabular-nums whitespace-nowrap">
                      {t.resolutionDueAt ? new Date(t.resolutionDueAt).toLocaleString() : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}