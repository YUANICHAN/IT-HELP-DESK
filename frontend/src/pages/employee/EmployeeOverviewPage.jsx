import { useQuery } from '@tanstack/react-query'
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
import { fetchDashboard } from '../../shared/api/dashboardApi.js'
import { dashboardKeys } from '../../shared/api/queryKeys.js'
import { AssetStatusBadge } from '../../shared/components/ItsmBadges.jsx'
import { isTicketHistoryEvent } from '../../shared/utils/ticketActivity.js'

export default function EmployeeOverviewPage() {
  const { user } = useAuth()
  const displayName = user?.displayName || user?.name || 'Employee'

  const { data: dashboard, isLoading, error } = useQuery({
    queryKey: dashboardKeys.detail({}),
    queryFn: ({ signal }) => fetchDashboard({}, { signal }),
  })

  const personal = dashboard?.sections?.personal
  const activeCount = personal?.activeTickets ?? 0
  const waitingCount = personal?.waitingForMyReply ?? 0
  const recentResolutions = personal?.recentResolutions ?? []
  const assignedEquipment = personal?.assignedEquipment ?? []
  const recentUpdates = (personal?.recentUpdates ?? []).filter(isTicketHistoryEvent)

  return (
    <div>
      {/* 1. Header & Self-Service Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="font-semibold text-zinc-950 tracking-tight text-base">
            Employee IT Support Portal
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Welcome back, {displayName}. Track requests and assigned equipment.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/employee/assigned-assets"
            className="px-3 py-1.5 text-xs font-medium bg-white border border-zinc-200 rounded-lg text-zinc-950 hover:bg-zinc-50 no-underline inline-flex items-center gap-1.5 transition-colors"
          >
            <Laptop className="w-3.5 h-3.5 text-zinc-500" />
            Assigned Assets
          </Link>

          <Link
            to="/employee/submit-request"
            className="px-3.5 py-1.5 text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg no-underline inline-flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Submit a Request
          </Link>
        </div>
      </div>

      {error ? (
        <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {error.message || 'Unable to load dashboard metrics.'}
        </div>
      ) : null}

      {/* 2. Personal KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-5">
        <div className="bg-white border border-zinc-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-zinc-500 font-medium">
            <span>Active Backlog</span>
            <Ticket className="w-4 h-4 text-zinc-900" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold text-zinc-950 font-mono tabular-nums">
              {isLoading ? '—' : activeCount}
            </span>
            <span className="text-[11px] text-zinc-500">Open requests</span>
          </div>
        </div>

        <div className="bg-white border border-zinc-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-zinc-500 font-medium">
            <span>Waiting for My Reply</span>
            <Clock className="w-4 h-4 text-zinc-500" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold text-zinc-950 font-mono tabular-nums">
              {isLoading ? '—' : waitingCount}
            </span>
            <span className="text-[11px] font-medium text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded-md border border-amber-200">
              Action needed
            </span>
          </div>
        </div>

        <div className="bg-white border border-zinc-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-zinc-500 font-medium">
            <span>Resolved in Period</span>
            <CheckCircle2 className="w-4 h-4 text-zinc-500" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold text-zinc-950 font-mono tabular-nums">
              {isLoading ? '—' : recentResolutions.length}
            </span>
            <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-md border border-emerald-200">
              Completed
            </span>
          </div>
        </div>

        <div className="bg-white border border-zinc-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-zinc-500 font-medium">
            <span>Assigned Hardware</span>
            <HardDrive className="w-4 h-4 text-zinc-400" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold text-zinc-950 font-mono tabular-nums">
              {isLoading ? '—' : assignedEquipment.length}
            </span>
            <span className="text-[11px] text-zinc-500">Active custody</span>
          </div>
        </div>
      </div>

      {/* 3. Self-Service Quick Shortcuts */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mb-5">
        <Link
          to="/employee/submit-request"
          className="bg-white border border-zinc-200 hover:border-zinc-900 rounded-xl p-3.5 no-underline flex items-center gap-3 transition-colors group"
        >
          <div className="w-8 h-8 rounded-lg bg-zinc-50 text-zinc-900 flex items-center justify-center shrink-0">
            <Laptop className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-semibold text-zinc-950 group-hover:text-zinc-900">
              Report Hardware Issue
            </div>
            <div className="text-[11px] text-zinc-500">
              Laptop, monitor, dock, or peripheral repair
            </div>
          </div>
        </Link>

        <Link
          to="/employee/submit-request"
          className="bg-white border border-zinc-200 hover:border-zinc-900 rounded-xl p-3.5 no-underline flex items-center gap-3 transition-colors group"
        >
          <div className="w-8 h-8 rounded-lg bg-zinc-100 text-zinc-700 flex items-center justify-center shrink-0">
            <FilePlus2 className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-semibold text-zinc-950 group-hover:text-zinc-900">
              Request Software / Access
            </div>
            <div className="text-[11px] text-zinc-500">
              SSO permissions, licenses, or VPN provisioning
            </div>
          </div>
        </Link>

        <Link
          to="/employee/tickets"
          className="bg-white border border-zinc-200 hover:border-zinc-900 rounded-xl p-3.5 no-underline flex items-center gap-3 transition-colors group"
        >
          <div className="w-8 h-8 rounded-lg bg-zinc-100 text-zinc-950 flex items-center justify-center shrink-0">
            <MessageSquare className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-semibold text-zinc-950 group-hover:text-zinc-900">
              View Ticket Updates
            </div>
            <div className="text-[11px] text-zinc-500">
              Reply to IT technicians on active requests
            </div>
          </div>
        </Link>
      </div>

      {/* 4. Recent Ticket Activity & My Assigned Hardware */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 bg-white border border-zinc-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-zinc-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-950 tracking-tight">
              Recent Ticket Activity
            </h2>
            <Link
              to="/employee/tickets"
              className="text-xs font-medium text-zinc-900 no-underline hover:underline"
            >
              View all my tickets
            </Link>
          </div>

          {isLoading ? (
            <div className="p-6 text-xs text-zinc-500">Loading recent activity...</div>
          ) : recentUpdates.length === 0 ? (
            <div className="p-6 text-xs text-zinc-500">
              No recent ticket updates in this reporting period.
            </div>
          ) : (
            <div className="divide-y divide-zinc-100 text-xs">
              {recentUpdates.map((upd) => (
                <div key={upd.id} className="px-4 py-3 flex items-center justify-between gap-3">
                  <div>
                    <Link
                      to={`/employee/tickets/${upd.ticketId}`}
                      className="font-semibold text-zinc-900 no-underline hover:underline mr-2 font-mono"
                    >
                      {upd.reference}
                    </Link>
                    <span className="text-zinc-950 font-medium">
                      {upd.type.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <span className="text-[11px] text-zinc-500 font-mono tabular-nums">
                    {new Date(upd.occurredAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* My Assigned Hardware Card */}
        <div className="bg-white border border-zinc-200 rounded-xl p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-zinc-950 tracking-tight">
                My Assigned Hardware
              </h2>
              <Link
                to="/employee/assigned-assets"
                className="text-xs font-medium text-zinc-900 no-underline hover:underline"
              >
                Details
              </Link>
            </div>

            {isLoading ? (
              <div className="text-xs text-zinc-500">Loading assigned equipment...</div>
            ) : assignedEquipment.length === 0 ? (
              <div className="text-xs text-zinc-500">No equipment currently assigned.</div>
            ) : (
              <div className="space-y-3">
                {assignedEquipment.map((asset) => (
                  <div
                    key={asset.assetId}
                    className="p-3 rounded-lg bg-zinc-50 border border-zinc-200"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-zinc-900 font-mono tabular-nums">
                        {asset.assetTag}
                      </span>
                      <AssetStatusBadge status={asset.status} />
                    </div>
                    <div className="text-xs font-semibold text-zinc-950 mt-1 font-mono">
                      {asset.model || asset.category}
                    </div>
                    <Link
                      to={`/employee/submit-request?assetId=${asset.assetId}`}
                      className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-zinc-900 no-underline hover:underline"
                    >
                      <Wrench className="w-3 h-3" />
                      Report issue with this device
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
