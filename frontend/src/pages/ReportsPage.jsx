import { useState } from 'react'
import { Download } from 'lucide-react'
import { MOCK_ASSETS, MOCK_TICKETS } from '../shared/data/mockItsmData.js'

const CATEGORY_METRICS = [
  { category: 'Network & VPN', count: 18, avgResolution: '2.1h', slaCompliance: '98%' },
  { category: 'Hardware', count: 14, avgResolution: '5.4h', slaCompliance: '93%' },
  { category: 'Access & Permissions', count: 22, avgResolution: '1.3h', slaCompliance: '99%' },
  { category: 'Software', count: 16, avgResolution: '2.8h', slaCompliance: '96%' },
  { category: 'Security', count: 6, avgResolution: '1.1h', slaCompliance: '100%' },
]

export default function ReportsPage() {
  const [timeframe, setTimeframe] = useState('30d')
  const [exportedBanner, setExportedBanner] = useState(false)

  const totalAssets = MOCK_ASSETS.length
  const activeAssets = MOCK_ASSETS.filter((a) => a.status === 'Active').length
  const maintenanceAssets = MOCK_ASSETS.filter((a) => a.status === 'In Maintenance').length
  const stockAssets = MOCK_ASSETS.filter((a) => a.status === 'In Stock').length

  function handleExportCsv() {
    const headers = ['Ticket ID,Subject,Department,Category,Priority,Status,Updated']
    const rows = MOCK_TICKETS.map(
      (t) =>
        `"${t.id}","${t.subject.replace(/"/g, '""')}","${t.department}","${t.category}","${t.priority}","${t.status}","${t.updatedAt}"`
    )
    const blob = new Blob([headers.concat(rows).join('\n')], {
      type: 'text/csv;charset=utf-8;',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `lawflow-itsm-report-${timeframe}.csv`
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
          <h1 className="text-lg font-semibold text-[#172033] tracking-tight">
            Reports &amp; Analytics
          </h1>
          <p className="text-xs text-[#667085] mt-0.5">
            Service desk SLA compliance, mean time to resolution (MTTR), and asset lifecycle utilization.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={timeframe}
            onChange={(e) => setTimeframe(e.target.value)}
            className="h-8 px-2.5 text-xs bg-white border border-[#E7EAF0] rounded-[6px] text-[#172033]"
          >
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Quarter to Date (Q4)</option>
          </select>

          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3.5 py-1.5 text-xs font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-[6px] inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {exportedBanner ? (
        <div className="mb-4 px-3.5 py-2 rounded-[6px] bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-medium">
          Report CSV downloaded successfully.
        </div>
      ) : null}

      {/* Top Executive KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-5">
        <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4">
          <div className="text-xs text-[#667085] font-medium">SLA Compliance Rate</div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-semibold text-[#172033] tabular-nums">96.4%</span>
            <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
              Target 95%
            </span>
          </div>
        </div>

        <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4">
          <div className="text-xs text-[#667085] font-medium">Mean Time to Resolve</div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-semibold text-[#172033] tabular-nums">3.4 hrs</span>
            <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
              -18m faster
            </span>
          </div>
        </div>

        <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4">
          <div className="text-xs text-[#667085] font-medium">First-Contact Resolution</div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-semibold text-[#172033] tabular-nums">74.0%</span>
            <span className="text-[11px] text-[#667085]">76 tickets</span>
          </div>
        </div>

        <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4">
          <div className="text-xs text-[#667085] font-medium">Asset Fleet Utilization</div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-semibold text-[#172033] tabular-nums">
              {Math.round((activeAssets / totalAssets) * 100)}%
            </span>
            <span className="text-[11px] text-[#667085] tabular-nums">
              {activeAssets}/{totalAssets} active
            </span>
          </div>
        </div>
      </div>

      {/* Category Performance & Asset Fleet Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Ticket Volume & SLA by Category */}
        <div className="lg:col-span-2 bg-white border border-[#E7EAF0] rounded-[7px] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E7EAF0]">
            <h2 className="text-sm font-semibold text-[#172033]">
              Ticket Volume &amp; SLA Performance by Category
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F6F8FB] border-b border-[#E7EAF0] text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
                  <th className="py-2.5 px-3.5">Category</th>
                  <th className="py-2.5 px-3.5">Tickets</th>
                  <th className="py-2.5 px-3.5">Avg. MTTR</th>
                  <th className="py-2.5 px-3.5">SLA Met</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7EAF0] text-xs">
                {CATEGORY_METRICS.map((row) => (
                  <tr key={row.category} className="hover:bg-slate-50/90">
                    <td className="py-2.5 px-3.5 font-medium text-[#172033]">
                      {row.category}
                    </td>
                    <td className="py-2.5 px-3.5 tabular-nums text-[#172033]">
                      {row.count}
                    </td>
                    <td className="py-2.5 px-3.5 tabular-nums text-[#667085]">
                      {row.avgResolution}
                    </td>
                    <td className="py-2.5 px-3.5 tabular-nums font-semibold text-emerald-700">
                      {row.slaCompliance}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Asset Fleet Distribution */}
        <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[#172033]">
              Asset Lifecycle Breakdown
            </h2>
            <p className="text-xs text-[#667085] mb-4">
              Current hardware inventory by operational state
            </p>

            <div className="space-y-3.5 text-xs">
              {[
                { label: 'Active (Deployed)', count: activeAssets, color: 'bg-emerald-600' },
                { label: 'In Stock (Ready)', count: stockAssets, color: 'bg-[#2563EB]' },
                { label: 'In Maintenance / RMA', count: maintenanceAssets, color: 'bg-amber-500' },
              ].map((item) => {
                const pct = totalAssets > 0 ? Math.round((item.count / totalAssets) * 100) : 0
                return (
                  <div key={item.label}>
                    <div className="flex justify-between mb-1">
                      <span className="font-medium text-[#172033]">{item.label}</span>
                      <span className="text-[#667085] tabular-nums">
                        {item.count} ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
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

          <div className="mt-5 pt-3 border-t border-[#E7EAF0] flex items-center justify-between text-xs">
            <span className="text-[#667085]">Warranty Coverage</span>
            <span className="font-semibold text-[#172033] tabular-nums">
              100% Under Active Support
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}