import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import { useAuth } from '../features/auth/useAuth.js'
import { fetchReports } from '../shared/api/operationsApi.js'
import { reportKeys } from '../shared/api/queryKeys.js'

function formatBusinessSeconds(seconds) {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds <= 0) return '—'
  const hours = seconds / 3600
  return hours >= 1 ? `${hours.toFixed(1)}h` : `${Math.round(seconds / 60)}m`
}

export default function ReportsPage() {
  const { user } = useAuth()
  const [days, setDays] = useState(30)
  const [scope, setScope] = useState('auto')
  const [exportedBanner, setExportedBanner] = useState(false)

  const departmentId =
    scope === 'department' && user?.departmentId ? user.departmentId : undefined

  const { data: report, isLoading, error } = useQuery({
    queryKey: reportKeys.overview({ days, departmentId: departmentId || 'org' }),
    queryFn: async ({ signal }) => {
      const to = new Date()
      const from = new Date(to.getTime() - days * 86_400_000)
      const baseQuery = { from: from.toISOString(), to: to.toISOString() }
      try {
        return await fetchReports(
          departmentId ? { ...baseQuery, departmentId } : baseQuery,
          { signal },
        )
      } catch (err) {
        // Fallback to user's department scope if org-wide scope is restricted
        if (!departmentId && user?.departmentId && (err?.status === 403 || err?.status === 404)) {
          return fetchReports({ ...baseQuery, departmentId: user.departmentId }, { signal })
        }
        throw err
      }
    },
  })

  const backlog = report?.backlog ?? {}
  const sla = report?.serviceLevels ?? {}
  const attainment = sla.resolutionTargetAttainment ?? {}
  const resTime = sla.resolutionTime ?? {}
  const firstResp = sla.firstResponse ?? {}
  const overdue = sla.currentOverdueWorkload ?? {}
  const reopenings = report?.reopenings ?? {}
  const effort = report?.workEffort ?? {}
  const recurring = report?.recurringEquipmentIssues ?? {}
  const accountability = report?.assetAccountability ?? {}

  const totalAssets = accountability.totalAssets ?? 0
  const activeAssignments = accountability.activeAssignments ?? 0
  const sharedUnassigned = accountability.sharedUnassigned ?? 0
  const explicitUnassigned = accountability.explicitUnassigned ?? 0
  const utilizationPct =
    totalAssets > 0 ? Math.round((activeAssignments / totalAssets) * 100) : 0

  const slaCompliance =
    typeof attainment.percentage === 'number'
      ? `${attainment.percentage.toFixed(1)}%`
      : '—'

  const mttrDisplay = formatBusinessSeconds(resTime.medianSeconds)
  const statusEntries = Object.entries(backlog.byStatus ?? {})
  const priorityEntries = Object.entries(backlog.openByPriority ?? {})
  const recurringAssets = recurring.assets ?? []

  function handleExportCsv() {
    if (!report) return
    const rows = [
      ['Metric,Value'],
      [`Window (Days),${days}`],
      [`Open Backlog,${backlog.openBacklog ?? 0}`],
      [`Awaiting Confirmation,${backlog.awaitingConfirmation ?? 0}`],
      [`SLA Target Attainment,${slaCompliance}`],
      [`Median Resolution Time,${mttrDisplay}`],
      [`Median First Response,${formatBusinessSeconds(firstResp.medianSeconds)}`],
      [`Overdue Tickets,${overdue.distinctTickets ?? 0}`],
      [`Reopened Tickets,${reopenings.distinctTickets ?? 0}`],
      [`Total Assets,${totalAssets}`],
      [`Active Assignments,${activeAssignments}`],
      [`Available Unassigned,${explicitUnassigned}`],
    ]
    const blob = new Blob([rows.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `lawflaw-itsm-report-${days}d.csv`
    link.click()
    URL.revokeObjectURL(url)
    setExportedBanner(true)
    setTimeout(() => setExportedBanner(false), 3000)
  }

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="font-semibold text-zinc-950 tracking-tight text-base">
            Reports &amp; Analytics
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Service desk SLA attainment, business-hour resolution metrics, and asset accountability.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {user?.departmentId ? (
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              className="h-8 px-2.5 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-950"
            >
              <option value="auto">Scope: Organization</option>
              <option value="department">Scope: My Department</option>
            </select>
          ) : null}

          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="h-8 px-2.5 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-950"
          >
            <option value={7}>Last 7 Days</option>
            <option value={30}>Last 30 Days</option>
            <option value={90}>Last 90 Days</option>
          </select>

          <button
            type="button"
            disabled={!report}
            onClick={handleExportCsv}
            className="px-3.5 py-1.5 text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {exportedBanner ? (
        <div className="mb-4 px-3.5 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-medium">
          Report CSV downloaded successfully.
        </div>
      ) : null}

      {error ? (
        <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {error.message || 'Unable to load reporting data.'}
        </div>
      ) : null}

      {/* Top Executive KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-5">
        <div className="bg-white border border-zinc-200 rounded-xl p-4">
          <div className="text-xs text-zinc-500 font-medium">SLA Target Attainment</div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-semibold text-zinc-950 font-mono tabular-nums">
              {isLoading ? '—' : slaCompliance}
            </span>
            <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 font-mono tabular-nums rounded-md border border-emerald-200">
              {isLoading ? '' : `${attainment.numerator ?? 0}/${attainment.denominator ?? 0} met`}
            </span>
          </div>
        </div>

        <div className="bg-white border border-zinc-200 rounded-xl p-4">
          <div className="text-xs text-zinc-500 font-medium">Median Resolution Time</div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-semibold text-zinc-950 font-mono tabular-nums">
              {isLoading ? '—' : mttrDisplay}
            </span>
            <span className="text-[11px] text-zinc-500 font-mono tabular-nums">
              {isLoading ? '' : `P90: ${formatBusinessSeconds(resTime.p90Seconds)}`}
            </span>
          </div>
        </div>

        <div className="bg-white border border-zinc-200 rounded-xl p-4">
          <div className="text-xs text-zinc-500 font-medium">Open Ticket Backlog</div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-semibold text-zinc-950 font-mono tabular-nums">
              {isLoading ? '—' : (backlog.openBacklog ?? 0)}
            </span>
            <span className="text-[11px] text-zinc-500 font-mono tabular-nums">
              {isLoading ? '' : `${overdue.distinctTickets ?? 0} overdue`}
            </span>
          </div>
        </div>

        <div className="bg-white border border-zinc-200 rounded-xl p-4">
          <div className="text-xs text-zinc-500 font-medium">Asset Fleet Utilization</div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-semibold text-zinc-950 font-mono tabular-nums">
              {isLoading ? '—' : `${utilizationPct}%`}
            </span>
            <span className="text-[11px] text-zinc-500 font-mono tabular-nums">
              {isLoading ? '' : `${activeAssignments}/${totalAssets} assigned`}
            </span>
          </div>
        </div>
      </div>

      {/* Main Analytics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Ticket Backlog & SLA Breakdown Table */}
        <div className="lg:col-span-2 bg-white border border-zinc-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-zinc-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-950 tracking-tight">
              Ticket Backlog &amp; Service Level Summary
            </h2>
            <span className="text-[11px] text-zinc-500 font-mono">
              First Response Median: {formatBusinessSeconds(firstResp.medianSeconds)}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs bg-white">
              <thead>
                <tr className="bg-zinc-50 border-b border-zinc-200 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  <th className="py-2.5 px-3.5 text-[11px] font-medium uppercase tracking-wider text-zinc-500">Status / Queue</th>
                  <th className="py-2.5 px-3.5 text-right text-[11px] font-medium uppercase tracking-wider text-zinc-500">Ticket Count</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 text-xs">
                {isLoading ? (
                  <tr>
                    <td colSpan={2} className="py-8 text-center text-zinc-500">
                      Loading ticket breakdown…
                    </td>
                  </tr>
                ) : statusEntries.length === 0 ? (
                  <tr>
                    <td colSpan={2} className="py-8 text-center text-zinc-500">
                      No open or resolved tickets in the selected reporting window.
                    </td>
                  </tr>
                ) : (
                  statusEntries.map(([status, count]) => (
                    <tr key={status} className="hover:bg-zinc-50/70">
                      <td className="py-2.5 px-3.5 font-medium text-zinc-950">
                        {status.replace(/_/g, ' ')}
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-mono tabular-nums font-semibold text-zinc-950">
                        {count}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Secondary Operational Strip */}
          <div className="px-4 py-3 bg-zinc-50/70 border-t border-zinc-200 grid grid-cols-3 gap-3 text-xs">
            <div>
              <span className="text-zinc-500 block text-[11px]">Priority Breakdown</span>
              <span className="font-medium text-zinc-950">
                {priorityEntries.length > 0
                  ? priorityEntries.map(([p, c]) => `${p}: ${c}`).join(' · ')
                  : 'None open'}
              </span>
            </div>
            <div>
              <span className="text-zinc-500 block text-[11px]">Reopened Tickets</span>
              <span className="font-semibold text-zinc-950 font-mono tabular-nums">
                {reopenings.distinctTickets ?? 0} ({reopenings.events ?? 0} events)
              </span>
            </div>
            <div>
              <span className="text-zinc-500 block text-[11px]">Logged Work Effort</span>
              <span className="font-semibold text-zinc-950 font-mono tabular-nums">
                {effort.available
                  ? `${formatBusinessSeconds(effort.totalSeconds)} (${effort.entries ?? 0} logs)`
                  : 'N/A'}
              </span>
            </div>
          </div>
        </div>

        {/* Asset Accountability Distribution */}
        <div className="bg-white border border-zinc-200 rounded-xl p-4 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-semibold text-zinc-950 tracking-tight">
              Asset Accountability Breakdown
            </h2>
            <p className="text-xs text-zinc-500 mb-4">
              Custody allocation across accessible hardware inventory
            </p>

            <div className="space-y-3.5 text-xs">
              {[
                { label: 'Active Assignments', count: activeAssignments, color: 'bg-zinc-900' },
                { label: 'Available / Unassigned', count: explicitUnassigned, color: 'bg-zinc-400' },
                { label: 'Shared Pool (Unassigned)', count: sharedUnassigned, color: 'bg-zinc-200' },
              ].map((item) => {
                const pct = totalAssets > 0 ? Math.round((item.count / totalAssets) * 100) : 0
                return (
                  <div key={item.label}>
                    <div className="flex justify-between mb-1">
                      <span className="font-medium text-zinc-950">{item.label}</span>
                      <span className="text-zinc-500 font-mono tabular-nums">
                        {item.count} ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-zinc-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${item.color} rounded-full`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="mt-5 pt-3 border-t border-zinc-200 flex items-center justify-between text-xs">
            <span className="text-zinc-500">Recurring Repair Assets</span>
            <span className="font-semibold text-zinc-950 font-mono tabular-nums">
              {recurring.recurringAssets ?? 0} ({recurringAssets.length} repaired in period)
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
