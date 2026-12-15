import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Search, Shield, Trash2 } from 'lucide-react'
import { useAuth } from '../features/auth/useAuth.js'
import {
  createAccessGrant,
  fetchDirectory,
  revokeAccessGrant,
} from '../shared/api/operationsApi.js'
import { adminKeys } from '../shared/api/queryKeys.js'
import { useToast } from '../shared/feedback/useToast.js'
import { ROLES, normalizeRole } from '../shared/config/navigation.js'
import Modal from '../shared/components/Modal.jsx'

const CAPABILITIES = [
  'support',
  'ticket_triage',
  'department_supervise',
  'asset_manage',
]

function getInitials(name = '') {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'U'
  )
}

function EmployeeAvatar({ name, avatarUrl, size = 'w-8 h-8' }) {
  const [failedUrl, setFailedUrl] = useState(null)
  const validUrl = avatarUrl && avatarUrl !== failedUrl ? avatarUrl : ''

  if (validUrl) {
    return (
      <img
        src={validUrl}
        alt={name || 'Employee'}
        onError={() => setFailedUrl(validUrl)}
        className={`${size} rounded-[6px] object-cover border border-[#E7EAF0] shrink-0`}
      />
    )
  }

  return (
    <div
      className={`${size} rounded-[6px] bg-slate-800 text-white text-[11px] font-semibold flex items-center justify-center shrink-0`}
    >
      {getInitials(name)}
    </div>
  )
}

function roleBadgeStyle(role) {
  const norm = normalizeRole(role)
  if (norm === ROLES.ADMIN) {
    return {
      label: 'Administrator',
      cls: 'bg-blue-50 text-[#2563EB] border-blue-200',
    }
  }
  if (norm === ROLES.TECHNICIAN) {
    return {
      label: 'Technician',
      cls: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    }
  }
  return {
    label: 'Employee',
    cls: 'bg-slate-100 text-[#667085] border-[#E7EAF0]',
  }
}

export default function EmployeesPage() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const isAdmin = normalizeRole(user?.role) === ROLES.ADMIN

  const [deptFilter, setDeptFilter] = useState('ALL')
  const [search, setSearch] = useState('')
  const [selectedEmployeeId, setSelectedEmployeeId] = useState(null)
  const [capability, setCapability] = useState('support')
  const [departmentScopeId, setDepartmentScopeId] = useState('')
  const [modalError, setModalError] = useState('')

  const directoryQuery = useQuery({
    queryKey: [...adminKeys.all, 'directory'],
    queryFn: ({ signal }) => fetchDirectory({ signal }),
    enabled: isAdmin,
  })

  const employees = useMemo(
    () => directoryQuery.data?.employees ?? [],
    [directoryQuery.data?.employees],
  )
  const departments = directoryQuery.data?.departments ?? []

  const selectedEmployee = useMemo(
    () => employees.find((e) => e.id === selectedEmployeeId) || null,
    [employees, selectedEmployeeId],
  )

  const filteredEmployees = useMemo(() => {
    return employees.filter((emp) => {
      if (deptFilter !== 'ALL' && emp.departmentId !== deptFilter) return false
      if (search.trim()) {
        const q = search.toLowerCase()
        const match =
          emp.displayName.toLowerCase().includes(q) ||
          emp.email.toLowerCase().includes(q) ||
          (emp.title || '').toLowerCase().includes(q) ||
          emp.departmentName.toLowerCase().includes(q)
        if (!match) return false
      }
      return true
    })
  }, [employees, deptFilter, search])

  const createMutation = useMutation({
    mutationFn: (payload) => createAccessGrant(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.all })
      showToast('Capability access grant added.')
      setModalError('')
    },
    onError: (err) => {
      setModalError(err?.message || 'Unable to grant capability.')
    },
  })

  const revokeMutation = useMutation({
    mutationFn: (grantId) => revokeAccessGrant(grantId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.all })
      showToast('Capability access revoked.')
    },
    onError: (err) => {
      setModalError(err?.message || 'Unable to revoke capability.')
    },
  })

  function handleGrantSubmit(e) {
    e.preventDefault()
    setModalError('')
    if (!selectedEmployee) return

    createMutation.mutate({
      userId: selectedEmployee.id,
      capability,
      departmentId: departmentScopeId ? departmentScopeId : null,
    })
  }

  return (
    <div>
      {/* Header */}
      <div className="mb-4">
        <h1 className="text-lg font-semibold text-[#172033] tracking-tight">
          Employees &amp; Departments
        </h1>
        <p className="text-xs text-[#667085] mt-0.5">
          Corporate directory, assigned hardware footprint, open support ticket load, and capability governance.
        </p>
      </div>

      {!isAdmin ? (
        <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-6 text-xs text-[#667085]">
          Corporate directory and access administration is restricted to Administrator accounts.
        </div>
      ) : (
        <>
          {directoryQuery.error ? (
            <div className="mb-4 p-3 rounded-[6px] bg-red-50 border border-red-200 text-xs text-red-700">
              {directoryQuery.error.message || 'Unable to load organization directory.'}
            </div>
          ) : null}

          {/* Department Filter Pills + Search */}
          <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-3 mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setDeptFilter('ALL')}
                className={`px-3 py-1 rounded-[6px] text-xs font-medium border transition-colors ${
                  deptFilter === 'ALL'
                    ? 'bg-[#2563EB] text-white border-[#2563EB]'
                    : 'bg-[#F6F8FB] text-[#667085] border-[#E7EAF0] hover:text-[#172033]'
                }`}
              >
                All ({employees.length})
              </button>
              {departments.map((dept) => (
                <button
                  key={dept.id}
                  type="button"
                  onClick={() => setDeptFilter(dept.id)}
                  className={`px-3 py-1 rounded-[6px] text-xs font-medium border transition-colors ${
                    deptFilter === dept.id
                      ? 'bg-[#2563EB] text-white border-[#2563EB]'
                      : 'bg-[#F6F8FB] text-[#667085] border-[#E7EAF0] hover:text-[#172033]'
                  }`}
                >
                  {dept.name}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-[#98A2B3] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter employee name or email..."
                className="w-full h-8 pl-8 pr-2.5 text-xs bg-[#F6F8FB] border border-[#E7EAF0] rounded-[6px] focus:bg-white focus:border-[#2563EB] focus:outline-none"
              />
            </div>
          </div>

          {/* Corporate Directory Table */}
          <div className="bg-white border border-[#E7EAF0] rounded-[7px] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F6F8FB] border-b border-[#E7EAF0] text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
                    <th className="py-2.5 px-3.5">Employee</th>
                    <th className="py-2.5 px-3.5">Department</th>
                    <th className="py-2.5 px-3.5">System Role</th>
                    <th className="py-2.5 px-3.5">Assigned Assets</th>
                    <th className="py-2.5 px-3.5">Open Tickets</th>
                    <th className="py-2.5 px-3.5">Account Status</th>
                    <th className="py-2.5 px-3.5 text-right">Capabilities</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7EAF0] text-xs">
                  {directoryQuery.isLoading ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-[#667085]">
                        Loading organization directory…
                      </td>
                    </tr>
                  ) : filteredEmployees.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-[#667085]">
                        No employees match the current filter criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredEmployees.map((emp) => {
                      const roleInfo = roleBadgeStyle(emp.role)
                      const isActive = emp.status === 'ACTIVE'
                      const activeGrantCount = emp.grants.filter(
                        (g) => !g.revokedAt && g.status !== 'REVOKED',
                      ).length

                      return (
                        <tr key={emp.id} className="hover:bg-slate-50/90 transition-colors">
                          <td className="py-2.5 px-3.5 whitespace-nowrap">
                            <div className="flex items-center gap-2.5">
                              <EmployeeAvatar
                                name={emp.displayName}
                                avatarUrl={emp.avatarUrl}
                              />
                              <div className="min-w-0">
                                <div className="font-semibold text-[#172033]">
                                  {emp.displayName}
                                </div>
                                <div className="text-[11px] text-[#667085]">
                                  {emp.title ? `${emp.title} · ` : ''}
                                  {emp.email}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5 px-3.5 text-[#172033] whitespace-nowrap">
                            {emp.departmentName}
                          </td>
                          <td className="py-2.5 px-3.5 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-[5px] text-[11px] font-medium border ${roleInfo.cls}`}
                            >
                              {roleInfo.label}
                            </span>
                          </td>
                          <td className="py-2.5 px-3.5 text-[#172033] tabular-nums whitespace-nowrap">
                            {emp.assignedAssetsCount} device(s)
                          </td>
                          <td className="py-2.5 px-3.5 text-[#172033] tabular-nums whitespace-nowrap">
                            {emp.openTicketsCount}
                          </td>
                          <td className="py-2.5 px-3.5 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                                isActive
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  isActive ? 'bg-emerald-600' : 'bg-amber-500'
                                }`}
                              />
                              {isActive ? 'Active' : emp.status}
                            </span>
                          </td>
                          <td className="py-2.5 px-3.5 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedEmployeeId(emp.id)
                                setCapability('support')
                                setDepartmentScopeId('')
                                setModalError('')
                              }}
                              className="px-2.5 py-1 text-[11px] font-medium bg-white border border-[#E7EAF0] hover:bg-slate-50 text-[#172033] rounded-[5px] inline-flex items-center gap-1"
                            >
                              <Shield className="w-3 h-3 text-[#2563EB]" />
                              Manage ({activeGrantCount})
                            </button>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Manage Employee Capabilities Modal */}
      <Modal
        isOpen={Boolean(selectedEmployee)}
        title={
          selectedEmployee
            ? `Access Capabilities — ${selectedEmployee.displayName}`
            : 'Access Capabilities'
        }
        onClose={() => setSelectedEmployeeId(null)}
        footer={
          <button
            type="button"
            onClick={() => setSelectedEmployeeId(null)}
            className="px-3.5 py-1.5 text-xs font-medium bg-white border border-[#E7EAF0] rounded-[6px] text-[#172033] hover:bg-slate-50"
          >
            Done
          </button>
        }
      >
        {selectedEmployee ? (
          <div className="space-y-4">
            {modalError ? (
              <div className="p-2.5 rounded-[6px] bg-red-50 border border-red-200 text-xs text-red-700">
                {modalError}
              </div>
            ) : null}

            {/* Active Grants List */}
            <div>
              <div className="text-xs font-semibold text-[#172033] mb-2">
                Active Capability Grants
              </div>
              {selectedEmployee.grants.filter(
                (g) => !g.revokedAt && g.status !== 'REVOKED',
              ).length === 0 ? (
                <div className="p-3 rounded-[6px] bg-[#F6F8FB] border border-[#E7EAF0] text-xs text-[#667085]">
                  No explicit capability grants assigned to this employee.
                </div>
              ) : (
                <div className="divide-y divide-[#E7EAF0] border border-[#E7EAF0] rounded-[6px]">
                  {selectedEmployee.grants
                    .filter((g) => !g.revokedAt && g.status !== 'REVOKED')
                    .map((g) => (
                      <div
                        key={g.id}
                        className="px-3 py-2 flex items-center justify-between text-xs"
                      >
                        <div>
                          <span className="font-mono font-medium text-[#172033]">
                            {g.capability}
                          </span>
                          <span className="text-[#667085] ml-2">
                            (
                            {departments.find(
                              (d) => d.id === (g.scope?.department?.id || g.departmentId),
                            )?.name || 'Organization-Wide'}
                            )
                          </span>
                        </div>
                        <button
                          type="button"
                          disabled={revokeMutation.isPending}
                          onClick={() => revokeMutation.mutate(g.id)}
                          className="px-2 py-0.5 text-[11px] font-medium text-red-700 hover:bg-red-50 rounded inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" />
                          Revoke
                        </button>
                      </div>
                    ))}
                </div>
              )}
            </div>

            {/* Grant New Capability Form */}
            <form
              onSubmit={handleGrantSubmit}
              className="pt-3 border-t border-[#E7EAF0] space-y-3"
            >
              <div className="text-xs font-semibold text-[#172033]">
                Grant Additional Capability
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-[#667085] mb-1">
                    Capability
                  </label>
                  <select
                    value={capability}
                    onChange={(e) => setCapability(e.target.value)}
                    className="w-full h-8 px-2 text-xs bg-white border border-[#E7EAF0] rounded-[6px]"
                  >
                    {CAPABILITIES.map((cap) => (
                      <option key={cap} value={cap}>
                        {cap}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#667085] mb-1">
                    Department Scope
                  </label>
                  <select
                    value={departmentScopeId}
                    onChange={(e) => setDepartmentScopeId(e.target.value)}
                    className="w-full h-8 px-2 text-xs bg-white border border-[#E7EAF0] rounded-[6px]"
                  >
                    <option value="">Organization-Wide</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="px-3 py-1.5 text-xs font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-[6px] inline-flex items-center gap-1 disabled:opacity-60"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {createMutation.isPending ? 'Granting…' : 'Grant Capability'}
                </button>
              </div>
            </form>
          </div>
        ) : null}
      </Modal>
    </div>
  )
}
