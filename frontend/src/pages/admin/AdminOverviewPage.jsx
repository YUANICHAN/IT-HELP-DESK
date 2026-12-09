import { Link } from 'react-router-dom'
import {
  ArrowLeftRight,
  CheckCircle,
  CheckCircle2,
  Clock,
  HardDrive,
  Laptop,
  MessageSquare,
  Plus,
  ShieldAlert,
  Ticket,
  Wrench,
} from 'lucide-react'
import { useAuth } from '../../features/auth/useAuth.js'
import { PriorityBadge, TicketStatusBadge } from '../../shared/components/ItsmBadges.jsx'

const ADMIN_RECENT_TICKETS = [
  {
    id: 'TCK-2409',
    subject: 'VPN Split-Tunnel dropping connection every 15 minutes on macOS',
    requester: 'Daniel Brooks',
    department: 'Engineering',
    priority: 'High',
    status: 'In Progress',
    updatedAt: '2026-12-09 13:40',
  },
  {
    id: 'TCK-2408',
    subject: 'NetSuite ERP SSO Role Provisioning for Q4 Audit',
    requester: 'Elena Rostova',
    department: 'Finance',
    priority: 'Critical',
    status: 'Open',
    updatedAt: '2026-12-09 10:15',
  },
  {
    id: 'TCK-2407',
    subject: 'Left Thunderbolt/USB-C ports not charging or detecting external display',
    requester: 'Sophia Alvarez',
    department: 'Engineering',
    priority: 'High',
    status: 'Pending',
    updatedAt: '2026-12-08 16:45',
  },
  {
    id: 'TCK-2406',
    subject: 'Adobe Creative Cloud license seat reassignment for new campaign',
    requester: 'David Kim',
    department: 'Marketing',
    priority: 'Medium',
    status: 'Resolved',
    updatedAt: '2026-12-05 15:20',
  },
  {
    id: 'TCK-2405',
    subject: 'Suspicious phishing email impersonating Payroll Direct Deposit update',
    requester: 'Hannah Lindqvist',
    department: 'Human Resources',
    priority: 'Critical',
    status: 'Resolved',
    updatedAt: '2026-12-04 11:10',
  },
]

const TREND_DATA = [
  { day: 'Dec 3', created: 7, resolved: 6 },
  { day: 'Dec 4', created: 9, resolved: 8 },
  { day: 'Dec 5', created: 6, resolved: 7 },
  { day: 'Dec 6', created: 11, resolved: 9 },
  { day: 'Dec 7', created: 4, resolved: 5 },
  { day: 'Dec 8', created: 8, resolved: 7 },
  { day: 'Dec 9', created: 10, resolved: 8 },
]

function formatUpdatedAt(value) {
  const [date, time] = value.split(' ')
  const [hours, minutes] = time.split(':').map(Number)
  const dateLabel = new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })

  return {
    date: dateLabel,
    time: `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${hours >= 12 ? 'PM' : 'AM'}`,
  }
}

export default function AdminOverviewPage({
  tickets = ADMIN_RECENT_TICKETS,
  stats,
}) {
  const { user } = useAuth()
  const displayName = user?.name || 'Administrator'

  // Admin KPI metrics (accepts live API stats or falls back to system defaults)
  const totalTickets = stats?.totalTickets ?? 6
  const openTickets = stats?.openTickets ?? 4
  const criticalOpen = stats?.criticalOpen ?? 1
  const resolvedThisMonth = stats?.resolvedThisMonth ?? 2
  const totalAssets = stats?.totalAssets ?? 8
  const inStockAssets = stats?.inStockAssets ?? 1
  const pendingTransfers = stats?.pendingTransfers ?? 1

  const statusGroups = [
    {
      label: 'Open',
      count: tickets.filter((t) => t.status === 'Open').length,
      color: 'bg-[#2563EB]',
    },
    {
      label: 'In Progress',
      count: tickets.filter((t) => t.status === 'In Progress').length,
      color: 'bg-indigo-600',
    },
    {
      label: 'Pending',
      count: tickets.filter((t) => t.status === 'Pending').length,
      color: 'bg-amber-500',
    },
    {
      label: 'Resolved',
      count: tickets.filter((t) => t.status === 'Resolved' || t.status === 'Closed').length,
      color: 'bg-emerald-600',
    },
  ]

  const maxTrendValue = 12

  return (
    <div>
      {/* 1. Page Heading & Admin Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-lg font-semibold text-[#172033] tracking-tight">
            Service Operations Overview
          </h1>
          <p className="text-xs text-[#667085] mt-0.5">
            Welcome back, {displayName}. Real-time service queue health, SLA compliance, and asset lifecycle summary.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/admin/assets"
            className="px-3 py-1.5 text-xs font-medium bg-white border border-[#E7EAF0] rounded-[6px] text-[#172033] hover:bg-slate-50 no-underline inline-flex items-center gap-1.5 transition-colors"
          >
            <Laptop className="w-3.5 h-3.5 text-[#667085]" />
            Asset Inventory
          </Link>

          <Link
            to="/admin/submit-request"
            className="px-3.5 py-1.5 text-xs font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-[6px] no-underline inline-flex items-center gap-1.5 shadow-xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Submit a Request
          </Link>
        </div>
      </div>

      {/* Admin Action Banner (Pending Custody Approvals) */}
      {pendingTransfers > 0 ? (
        <div className="mb-5 bg-amber-50/80 border border-amber-200 rounded-[7px] px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 text-xs text-amber-900">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              <strong className="font-semibold">{pendingTransfers} asset transfer request</strong>{' '}
              (TRF-308) is awaiting Administrator approval before custody reassignment.
            </span>
          </div>
          <Link
            to="/admin/asset-transfers"
            className="text-xs font-semibold text-amber-900 hover:text-amber-950 no-underline hover:underline shrink-0"
          >
            Review Approvals &rarr;
          </Link>
        </div>
      ) : null}

      {/* 2. KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-5">
        <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4">
          <div className="flex items-center justify-between text-xs text-[#667085] font-medium">
            <span>Total Tickets</span>
            <Ticket className="w-4 h-4 text-[#98A2B3]" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold text-[#172033] tabular-nums">
              {totalTickets}
            </span>
            <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
              +12% vs last mo
            </span>
          </div>
        </div>

        <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4">
          <div className="flex items-center justify-between text-xs text-[#667085] font-medium">
            <span>Open Tickets</span>
            <Clock className="w-4 h-4 text-[#2563EB]" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold text-[#172033] tabular-nums">
              {openTickets}
            </span>
            <span className="text-[11px] font-medium text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">
              {criticalOpen} critical
            </span>
          </div>
        </div>

        <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4">
          <div className="flex items-center justify-between text-xs text-[#667085] font-medium">
            <span>Resolved This Month</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold text-[#172033] tabular-nums">
              {resolvedThisMonth}
            </span>
            <span className="text-[11px] font-medium text-[#667085]">
              Avg 3.4h MTTR
            </span>
          </div>
        </div>

        <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4">
          <div className="flex items-center justify-between text-xs text-[#667085] font-medium">
            <span>Total IT Assets</span>
            <HardDrive className="w-4 h-4 text-[#98A2B3]" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold text-[#172033] tabular-nums">
              {totalAssets}
            </span>
            <span className="text-[11px] font-medium text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
              {inStockAssets} in stock
            </span>
          </div>
        </div>
      </div>

      {/* 3 & 4. Ticket Activity Chart & Status Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-5">
        <div className="lg:col-span-2 bg-white border border-[#E7EAF0] rounded-[7px] p-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-[#172033]">
                Ticket Activity Trend (7 Days)
              </h2>
              <p className="text-xs text-[#667085]">
                Daily incoming service requests vs. resolved tickets
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="flex items-center gap-1.5 text-[#667085]">
                <span className="w-2.5 h-2.5 rounded-[2px] bg-[#2563EB]" />
                Created
              </span>
              <span className="flex items-center gap-1.5 text-[#667085]">
                <span className="w-2.5 h-2.5 rounded-[2px] bg-emerald-500" />
                Resolved
              </span>
            </div>
          </div>

          <div className="h-44 flex items-end justify-between gap-2 sm:gap-4 pt-4 px-2 border-b border-[#E7EAF0]">
            {TREND_DATA.map((d) => {
              const hCreated = Math.round((d.created / maxTrendValue) * 100)
              const hResolved = Math.round((d.resolved / maxTrendValue) * 100)
              return (
                <div
                  key={d.day}
                  className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group"
                >
                  <div className="text-[10px] text-[#98A2B3] tabular-nums opacity-0 group-hover:opacity-100 transition-opacity">
                    {d.created}/{d.resolved}
                  </div>
                  <div className="w-full max-w-[38px] flex items-end justify-center gap-1 h-32">
                    <div
                      style={{ height: `${hCreated}%` }}
                      className="w-1/2 bg-[#2563EB] rounded-t-[3px] transition-all"
                      title={`Created: ${d.created}`}
                    />
                    <div
                      style={{ height: `${hResolved}%` }}
                      className="w-1/2 bg-emerald-500 rounded-t-[3px] transition-all"
                      title={`Resolved: ${d.resolved}`}
                    />
                  </div>
                </div>
              )
            })}
          </div>

          <div className="flex items-center justify-between gap-2 sm:gap-4 px-2 pt-2">
            {TREND_DATA.map((d) => (
              <div
                key={d.day}
                className="flex-1 text-center text-[11px] text-[#667085] tabular-nums"
              >
                {d.day}
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[#172033]">
              Ticket Status Distribution
            </h2>
            <p className="text-xs text-[#667085] mb-4">
              Current queue breakdown by workflow stage
            </p>
            <div className="space-y-3.5">
              {statusGroups.map((g) => {
                const pct =
                  tickets.length > 0 ? Math.round((g.count / tickets.length) * 100) : 0
                return (
                  <div key={g.label}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-medium text-[#172033]">{g.label}</span>
                      <span className="text-[#667085] tabular-nums">
                        {g.count} ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${g.color} rounded-full transition-all`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="mt-5 pt-3 border-t border-[#E7EAF0] flex items-center justify-between text-xs">
            <span className="text-[#667085]">SLA Resolution Target</span>
            <span className="font-semibold text-emerald-700 tabular-nums">
              96.4% On-Time
            </span>
          </div>
        </div>
      </div>

      {/* 5 & 6. Recent Service Tickets Table & Operational Activity Feed */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 bg-white border border-[#E7EAF0] rounded-[7px] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E7EAF0] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#172033]">
              Recent Service Tickets
            </h2>
            <Link
              to="/admin/tickets"
              className="text-xs font-medium text-[#2563EB] no-underline hover:underline"
            >
              View all tickets
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full table-fixed text-left border-collapse">
              <colgroup>
                <col className="w-[12%]" />
                <col className="w-[27%]" />
                <col className="w-[18%]" />
                <col className="w-[15%]" />
                <col className="w-[16%]" />
                <col className="w-[12%]" />
              </colgroup>
              <thead>
                <tr className="bg-[#F6F8FB] border-b border-[#E7EAF0] text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
                  <th className="py-2.5 px-2.5">ID</th>
                  <th className="py-2.5 px-2.5">Subject</th>
                  <th className="py-2.5 px-2.5">Requester</th>
                  <th className="py-2.5 px-2.5">Priority</th>
                  <th className="py-2.5 px-2.5">Status</th>
                  <th className="py-2.5 px-2.5">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7EAF0] text-xs">
                {tickets.slice(0, 5).map((t) => {
                  const updatedAt = formatUpdatedAt(t.updatedAt)
                  return (
                  <tr
                    key={t.id}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-2.5 px-2.5 font-semibold tabular-nums whitespace-nowrap">
                      <Link
                        to={`/admin/tickets/${t.id}`}
                        className="text-[#2563EB] no-underline hover:underline"
                      >
                        {t.id}
                      </Link>
                    </td>
                    <td className="py-2.5 px-2.5 font-medium text-[#172033] max-w-[190px] xl:max-w-[220px] truncate">
                      <Link
                        to={`/admin/tickets/${t.id}`}
                        className="text-[#172033] no-underline hover:text-[#2563EB]"
                      >
                        {t.subject}
                      </Link>
                    </td>
                    <td className="py-2.5 px-2.5 text-[#667085] whitespace-nowrap">
                      {t.requester}
                    </td>
                    <td className="py-2.5 px-2.5">
                      <PriorityBadge
                        priority={t.priority}
                        className="!px-1 !py-0.5 !text-[11px]"
                      />
                    </td>
                    <td className="py-2.5 px-2.5">
                      <TicketStatusBadge
                        status={t.status}
                        className="!px-1 !py-0.5 !text-[11px] gap-1"
                      />
                    </td>
                    <td className="py-2.5 px-2.5 text-[#667085] tabular-nums whitespace-nowrap">
                      <time
                        dateTime={t.updatedAt.replace(' ', 'T')}
                        className="text-[11px] leading-4"
                      >
                        <span className="block">{updatedAt.date}</span>
                        <span className="block">{updatedAt.time}</span>
                      </time>
                    </td>
                  </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4">
          <h2 className="text-sm font-semibold text-[#172033] mb-3">
            Recent Operational Activity
          </h2>
          <div className="space-y-3.5">
            <div className="flex items-start gap-2.5 text-xs">
              <div className="w-6 h-6 rounded-[5px] bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0 mt-0.5">
                <MessageSquare className="w-3.5 h-3.5" />
              </div>
              <div>
                <p className="text-[#172033]">
                  <span className="font-semibold">Priya Nair</span> posted a diagnostic
                  update on{' '}
                  <Link
                    to="/admin/tickets/TCK-2409"
                    className="text-[#2563EB] font-medium no-underline hover:underline"
                  >
                    TCK-2409
                  </Link>
                </p>
                <span className="text-[11px] text-[#98A2B3]">40 minutes ago</span>
              </div>
            </div>

            <div className="flex items-start gap-2.5 text-xs">
              <div className="w-6 h-6 rounded-[5px] bg-amber-50 text-amber-700 flex items-center justify-center shrink-0 mt-0.5">
                <ArrowLeftRight className="w-3.5 h-3.5" />
              </div>
              <div>
                <p className="text-[#172033]">
                  <Link
                    to="/admin/asset-transfers"
                    className="font-semibold text-[#172033] no-underline hover:text-[#2563EB]"
                  >
                    TRF-308
                  </Link>{' '}
                  initiated for Dell Latitude 7450 (
                  <span className="tabular-nums font-medium">AST-1105</span>)
                </p>
                <span className="text-[11px] text-[#98A2B3]">1 hour ago</span>
              </div>
            </div>

            <div className="flex items-start gap-2.5 text-xs">
              <div className="w-6 h-6 rounded-[5px] bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                <CheckCircle className="w-3.5 h-3.5" />
              </div>
              <div>
                <p className="text-[#172033]">
                  <span className="font-semibold">Marcus Chen</span> resolved phishing
                  incident{' '}
                  <Link
                    to="/admin/tickets/TCK-2405"
                    className="text-[#2563EB] font-medium no-underline hover:underline"
                  >
                    TCK-2405
                  </Link>
                </p>
                <span className="text-[11px] text-[#98A2B3]">Dec 4, 11:10</span>
              </div>
            </div>

            <div className="flex items-start gap-2.5 text-xs">
              <div className="w-6 h-6 rounded-[5px] bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                <Wrench className="w-3.5 h-3.5" />
              </div>
              <div>
                <p className="text-[#172033]">
                  <span className="font-semibold">Liam O&rsquo;Connor</span> logged RMA
                  hardware repair on{' '}
                  <Link
                    to="/admin/assets/AST-1094"
                    className="tabular-nums font-medium text-[#172033] no-underline hover:text-[#2563EB]"
                  >
                    AST-1094
                  </Link>
                </p>
                <span className="text-[11px] text-[#98A2B3]">Dec 6, 15:10</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}