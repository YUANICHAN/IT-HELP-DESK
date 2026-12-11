import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Plus,
  ShieldAlert,
  Users,
} from 'lucide-react'
import { fetchDashboard } from '../../shared/api/dashboardApi.js'
import { dashboardKeys } from '../../shared/api/queryKeys.js'

export default function AdminOverviewPage() {
  const { data: dashboard, isLoading, error } = useQuery({
    queryKey: dashboardKeys.detail({}),
    queryFn: ({ signal }) => fetchDashboard({}, { signal }),
  })

  const admin = dashboard?.sections?.administration
  const accounts = admin?.accounts ?? {}
  const issues = admin?.configurationIssues ?? {}
  const health = admin?.health

  const totalAccounts = Object.values(accounts).reduce((sum, n) => sum + (Number(n) || 0), 0)

  return (
    <div>
      {/* 1. Header & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-lg font-semibold text-[#172033] tracking-tight">
            IT Operations Overview
          </h1>
          <p className="text-xs text-[#667085] mt-0.5">
            Live organization health, user account provisioning, and governance configuration.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/admin/asset-transfers"
            className="px-3 py-1.5 text-xs font-medium bg-white border border-[#E7EAF0] rounded-[6px] text-[#172033] hover:bg-slate-50 no-underline inline-flex items-center gap-1.5 transition-colors"
          >
            Asset Transfers
          </Link>
          <Link
            to="/admin/submit-request"
            className="px-3.5 py-1.5 text-xs font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-[6px] no-underline inline-flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            New Ticket
          </Link>
        </div>
      </div>

      {error ? (
        <div className="mb-4 p-3 rounded-[6px] bg-red-50 border border-red-200 text-xs text-red-700">
          {error.message || 'Unable to load administration dashboard.'}
        </div>
      ) : null}

      {/* 2. KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-5">
        <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4">
          <div className="flex items-center justify-between text-xs text-[#667085] font-medium">
            <span>Total User Accounts</span>
            <Users className="w-4 h-4 text-[#2563EB]" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold text-[#172033] tabular-nums">
              {isLoading ? '—' : totalAccounts}
            </span>
            <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
              {accounts.ACTIVE ?? 0} active
            </span>
          </div>
        </div>

        <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4">
          <div className="flex items-center justify-between text-xs text-[#667085] font-medium">
            <span>Approval Services</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold text-[#172033] tabular-nums">
              {isLoading ? '—' : (issues.approvalRequiredServices ?? 0)}
            </span>
            <span className="text-[11px] text-[#667085]">Active catalog items</span>
          </div>
        </div>

        <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4">
          <div className="flex items-center justify-between text-xs text-[#667085] font-medium">
            <span>Missing Approvers</span>
            <ShieldAlert className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold text-[#172033] tabular-nums">
              {isLoading ? '—' : (issues.departmentsWithoutDesignatedApprover ?? 0)}
            </span>
            <span className="text-[11px] font-medium text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">
              Departments
            </span>
          </div>
        </div>

        <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4">
          <div className="flex items-center justify-between text-xs text-[#667085] font-medium">
            <span>System Health</span>
            <Activity className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold text-[#172033] capitalize">
              {isLoading ? '—' : (health?.status || 'Healthy')}
            </span>
            <span className="text-[11px] text-[#667085]">
              {dashboard?.timezone || 'UTC'}
            </span>
          </div>
        </div>
      </div>

      {/* 3. Governance & Configuration Checks */}
      <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4">
        <h2 className="text-sm font-semibold text-[#172033] mb-3">
          Governance &amp; Configuration Status
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded-[6px] bg-[#F6F8FB] border border-[#E7EAF0]">
            <div className="text-[#667085]">Organization Backup Approver</div>
            <div className="font-semibold text-[#172033] mt-1 flex items-center gap-1.5">
              {issues.organizationBackupApproverConfigured ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  Configured
                </>
              ) : (
                <>
                  <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                  Not Configured
                </>
              )}
            </div>
          </div>

          <div className="p-3 rounded-[6px] bg-[#F6F8FB] border border-[#E7EAF0]">
            <div className="text-[#667085]">Inactive Departments</div>
            <div className="font-semibold text-[#172033] mt-1 tabular-nums">
              {isLoading ? '—' : (issues.inactiveDepartments ?? 0)}
            </div>
          </div>

          <div className="p-3 rounded-[6px] bg-[#F6F8FB] border border-[#E7EAF0]">
            <div className="text-[#667085]">Reporting Window</div>
            <div className="font-semibold text-[#172033] mt-1 tabular-nums">
              {dashboard?.period
                ? `${new Date(dashboard.period.startInclusive).toLocaleDateString()} – ${new Date(dashboard.period.endExclusive).toLocaleDateString()}`
                : '—'}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}