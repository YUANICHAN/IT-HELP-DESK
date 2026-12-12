import { useQuery } from '@tanstack/react-query'
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  ShieldAlert,
  Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { fetchAdminOverview } from '../../shared/api/operationsApi.js'
import { adminKeys } from '../../shared/api/queryKeys.js'
import AdminAuditLogPanel from './AdminAuditLogPanel.jsx'

function StatusMark({ ready }) {
  return ready
    ? <CheckCircle2 className="inline h-3.5 w-3.5 text-emerald-600" aria-label="Ready" />
    : <AlertCircle className="inline h-3.5 w-3.5 text-amber-600" aria-label="Needs attention" />
}

export default function AdminOverviewPage() {
  const { data: overview, isLoading, error } = useQuery({
    queryKey: adminKeys.overview(),
    queryFn: ({ signal }) => fetchAdminOverview({ signal }),
  })
  const summary = overview?.summary
  const accounts = summary?.accounts ?? {}
  const telemetry = overview?.telemetry
  const totalAccounts = Object.values(accounts).reduce((sum, count) => sum + (Number(count) || 0), 0)

  return (
    <div>
      <div className="mb-5">
        <h1 className="text-lg font-semibold tracking-tight text-[#172033]">
          System Governance &amp; Health Overview
        </h1>
        <p className="mt-0.5 text-xs text-[#667085]">
          Organization readiness, system telemetry, and security activity.
        </p>
      </div>

      {error ? (
        <div role="alert" className="mb-4 rounded-[6px] border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {error.message || 'Unable to load administrator governance overview.'}
        </div>
      ) : null}

      <div className="mb-5 grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="rounded-[7px] border border-[#E7EAF0] bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-[#667085]">
            <span>Total User Accounts</span><Users className="h-4 w-4 text-[#2563EB]" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold tabular-nums text-[#172033]">{isLoading ? '—' : totalAccounts}</span>
            <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-medium text-emerald-700">{accounts.ACTIVE ?? 0} active</span>
          </div>
        </div>
        <div className="rounded-[7px] border border-[#E7EAF0] bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-[#667085]">
            <span>Approval Services</span><CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold tabular-nums text-[#172033]">{isLoading ? '—' : summary?.approvalRequiredServices ?? 0}</span>
            <span className="text-[11px] text-[#667085]">Active catalog items</span>
          </div>
        </div>
        <div className="rounded-[7px] border border-[#E7EAF0] bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-[#667085]">
            <span>Missing Approvers</span><ShieldAlert className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold tabular-nums text-[#172033]">{isLoading ? '—' : summary?.departmentsWithoutApprover ?? 0}</span>
            <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-700">Departments</span>
          </div>
        </div>
        <div className="rounded-[7px] border border-[#E7EAF0] bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-[#667085]">
            <span>System Health</span><Activity className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold capitalize text-[#172033]">{isLoading ? '—' : summary?.health?.status ?? 'unknown'}</span>
            <span className="text-[11px] text-[#667085]">Live</span>
          </div>
        </div>
      </div>

      <section className="mb-5 rounded-[7px] border border-[#E7EAF0] bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#172033]">Department Readiness &amp; Approver Coverage</h2>
            <p className="mt-1 text-xs text-[#667085]">Active user, support coverage, approval, and location readiness.</p>
          </div>
          <Link to="/admin/employees" className="text-xs font-medium text-[#2563EB] hover:underline">
            Employees &amp; Departments
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="border-b border-[#E7EAF0] text-[10px] uppercase tracking-wide text-[#667085]">
              <tr>
                <th className="py-2 pr-3 font-semibold">Department</th>
                <th className="py-2 pr-3 font-semibold">Active users</th>
                <th className="py-2 pr-3 font-semibold">Support technicians</th>
                <th className="py-2 pr-3 font-semibold">Approver coverage</th>
                <th className="py-2 pr-3 font-semibold">Triage / supervisor</th>
                <th className="py-2 font-semibold">Active locations</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F2F5]">
              {isLoading ? (
                <tr><td colSpan="6" className="py-5 text-[#667085]">Loading department readiness…</td></tr>
              ) : overview?.departmentReadiness?.length ? overview.departmentReadiness.map((department) => {
                const hasSupport = department.activeSupportTechnicianCount > 0
                return (
                  <tr key={department.id}>
                    <td className="py-2.5 pr-3">
                      <span className="font-semibold text-[#172033]">{department.name}</span>
                      <span className="ml-1.5 text-[10px] text-[#667085]">{department.code}</span>
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums">{department.activeUserCount}</td>
                    <td className="py-2.5 pr-3">
                      <StatusMark ready={hasSupport} /> <span className={hasSupport ? '' : 'text-amber-700'}>{department.activeSupportTechnicianCount}</span>
                    </td>
                    <td className="py-2.5 pr-3">
                      <StatusMark ready={department.hasApprover} />
                      <span className={department.hasApprover ? '' : 'text-amber-700'}>{department.hasApprover ? 'Covered' : 'Missing'}</span>
                    </td>
                    <td className="py-2.5 pr-3 text-[#667085]">
                      {department.hasTicketTriage ? 'Triage' : '—'}{department.hasTicketTriage && department.hasDepartmentSupervisor ? ' / ' : ''}{department.hasDepartmentSupervisor ? 'Supervisor' : ''}
                    </td>
                    <td className="py-2.5 tabular-nums">{department.activeLocationCount}</td>
                  </tr>
                )
              }) : (
                <tr><td colSpan="6" className="py-5 text-[#667085]">No active departments found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(260px,0.8fr)_minmax(0,1.8fr)]">
        <section className="rounded-[7px] border border-[#E7EAF0] bg-white p-4">
          <h2 className="text-sm font-semibold text-[#172033]">Outbox Queue, Active Sessions &amp; Role Distribution</h2>
          <p className="mt-1 text-xs text-[#667085]">Organization-wide operational telemetry only.</p>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {[
              ['Pending', telemetry?.outbox?.pending],
              ['Failed', telemetry?.outbox?.failed],
              ['Delivered · 24h', telemetry?.outbox?.deliveredLast24Hours],
            ].map(([label, count]) => (
              <div key={label} className="rounded border border-[#E7EAF0] bg-[#F8FAFC] p-2.5">
                <div className="text-[10px] text-[#667085]">{label}</div>
                <div className="mt-1 text-lg font-semibold tabular-nums text-[#172033]">{isLoading ? '—' : count ?? 0}</div>
              </div>
            ))}
          </div>
          <div className="mt-3 rounded border border-[#E7EAF0] p-3">
            <div className="flex justify-between text-xs">
              <span className="text-[#667085]">Active sessions</span>
              <span className="font-semibold tabular-nums text-[#172033]">{isLoading ? '—' : telemetry?.activeSessions ?? 0}</span>
            </div>
            {['EMPLOYEE', 'TECHNICIAN', 'ADMINISTRATOR'].map((role) => (
              <div key={role} className="mt-2 flex justify-between text-xs">
                <span className="text-[#667085]">{role.replace('_', ' ')}</span>
                <span className="font-medium tabular-nums text-[#172033]">
                  {isLoading ? '—' : telemetry?.activeRoleCounts?.[role] ?? 0}
                  <span className="ml-1 text-[10px] text-[#98A2B3]">/ {telemetry?.roleCounts?.[role] ?? 0}</span>
                </span>
              </div>
            ))}
            <div className="mt-3 border-t border-[#E7EAF0] pt-2 flex justify-between text-xs">
              <span className="text-[#667085]">Must change password</span>
              <span className="font-semibold tabular-nums text-[#172033]">{isLoading ? '—' : telemetry?.mustChangePasswordCount ?? 0}</span>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            <div className="rounded bg-[#F8FAFC] p-2.5">
              <div className="text-[10px] text-[#667085]">Organization backup approver</div>
              <div className="mt-1 font-semibold text-[#172033]">
                {isLoading ? '—' : summary?.organizationBackupApproverConfigured ? 'Configured' : 'Not configured'}
              </div>
            </div>
            <div className="rounded bg-[#F8FAFC] p-2.5">
              <div className="text-[10px] text-[#667085]">Inactive departments</div>
              <div className="mt-1 font-semibold tabular-nums text-[#172033]">{isLoading ? '—' : summary?.inactiveDepartments ?? 0}</div>
            </div>
          </div>
        </section>

        <div>
          <AdminAuditLogPanel />
          <div className="mt-2 text-right">
            <Link to="/admin/audit-logs" className="text-xs font-medium text-[#2563EB] hover:underline">
              View Full Audit History
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
