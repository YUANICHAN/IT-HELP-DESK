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
        className={`${size} rounded-lg object-cover border border-zinc-200 shrink-0`}
      />
    )
  }

  return (
    <div
      className={`${size} rounded-lg bg-zinc-800 text-white text-[11px] font-semibold flex items-center justify-center shrink-0`}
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
      cls: 'bg-zinc-50 text-zinc-900 border-zinc-200',
    }
  }
  if (norm === ROLES.TECHNICIAN) {
    return {
      label: 'Technician',
      cls: 'bg-zinc-50 text-zinc-900 border-zinc-200',
    }
  }
  return {
    label: 'Employee',
    cls: 'bg-zinc-100 text-zinc-500 border-zinc-200',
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
        <h1 className="font-semibold text-zinc-950 tracking-tight text-base">
          Employees &amp; Departments
        </h1>
        <p className="text-xs text-zinc-500 mt-0.5">
          Corporate directory, assigned hardware footprint, open support ticket load, and capability governance.
        </p>
      </div>

      {!isAdmin ? (
        <div className="bg-white border border-zinc-200 rounded-xl p-6 text-xs text-zinc-500">
          Corporate directory and access administration is restricted to Administrator accounts.
        </div>
      ) : (
        <>
          {directoryQuery.error ? (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {directoryQuery.error.message || 'Unable to load organization directory.'}
            </div>
          ) : null}

          {/* Department Filter Pills + Search */}
          <div className="bg-white border border-zinc-200 rounded-xl p-3 mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setDeptFilter('ALL')}
                className={`px-3 py-1 rounded-lg text-xs font-medium border transition-colors ${
                  deptFilter === 'ALL'
                    ? 'bg-zinc-900 text-white border-zinc-900'
                    : 'bg-zinc-50 text-zinc-500 border-zinc-200 hover:text-zinc-950'
                }`}
              >
                All ({employees.length})
              </button>
              {departments.map((dept) => (
                <button
                  key={dept.id}
                  type="button"
                  onClick={() => setDeptFilter(dept.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium border transition-colors ${
                    deptFilter === dept.id
                      ? 'bg-zinc-900 text-white border-zinc-900'
                      : 'bg-zinc-50 text-zinc-500 border-zinc-200 hover:text-zinc-950'
                  }`}
                >
                  {dept.name}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search employees"
              placeholder="Search"
                className="w-full h-8 pl-8 pr-2.5 text-xs bg-zinc-50 border border-zinc-200 rounded-lg focus:bg-white focus:border-zinc-900 focus:outline-none"
              />
            </div>
          </div>

          {/* Corporate Directory Table */}
          <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs bg-white">
                <thead>
                  <tr className="bg-zinc-50 border-b border-zinc-200 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                    <th className="py-2.5 px-3.5 text-[11px] font-medium uppercase tracking-wider text-zinc-500">Employee</th>
                    <th className="py-2.5 px-3.5 text-[11px] font-medium uppercase tracking-wider text-zinc-500">Department</th>
                    <th className="py-2.5 px-3.5 text-[11px] font-medium uppercase tracking-wider text-zinc-500">System Role</th>
                    <th className="py-2.5 px-3.5 text-[11px] font-medium uppercase tracking-wider text-zinc-500">Assigned Assets</th>
                    <th className="py-2.5 px-3.5 text-[11px] font-medium uppercase tracking-wider text-zinc-500">Open Tickets</th>
                    <th className="py-2.5 px-3.5 text-[11px] font-medium uppercase tracking-wider text-zinc-500">Account Status</th>
                    <th className="py-2.5 px-3.5 text-right text-[11px] font-medium uppercase tracking-wider text-zinc-500">Capabilities</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-xs">
                  {directoryQuery.isLoading ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-zinc-500">
                        Loading organization directory…
                      </td>
                    </tr>
                  ) : filteredEmployees.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-zinc-500">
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
                        <tr key={emp.id} className="hover:bg-zinc-50/70 transition-colors">
                          <td className="py-2.5 px-3.5 whitespace-nowrap">
                            <div className="flex items-center gap-2.5">
                              <EmployeeAvatar
                                name={emp.displayName}
                                avatarUrl={emp.avatarUrl}
                              />
                              <div className="min-w-0">
                                <div className="font-semibold text-zinc-950">
                                  {emp.displayName}
                                </div>
                                <div className="text-[11px] text-zinc-500">
                                  {emp.title ? `${emp.title} · ` : ''}
                                  {emp.email}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5 px-3.5 text-zinc-950 whitespace-nowrap">
                            {emp.departmentName}
                          </td>
                          <td className="py-2.5 px-3.5 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-md font-mono uppercase text-[11px] font-medium border ${roleInfo.cls}`}
                            >
                              {roleInfo.label}
                            </span>
                          </td>
                          <td className="py-2.5 px-3.5 text-zinc-950 font-mono tabular-nums whitespace-nowrap">
                            {emp.assignedAssetsCount} device(s)
                          </td>
                          <td className="py-2.5 px-3.5 text-zinc-950 font-mono tabular-nums whitespace-nowrap">
                            {emp.openTicketsCount}
                          </td>
                          <td className="py-2.5 px-3.5 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                                isActive
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-amber-50 text-amber-700 border-amber-200'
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
                              className="px-2.5 py-1 text-[11px] font-medium bg-white border border-zinc-200 hover:bg-zinc-50 text-zinc-950 rounded-md inline-flex items-center gap-1"
                            >
                              <Shield className="w-3 h-3 text-zinc-900" />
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
            className="px-3.5 py-1.5 text-xs font-medium bg-white border border-zinc-200 rounded-lg text-zinc-950 hover:bg-zinc-50"
          >
            Done
          </button>
        }
      >
        {selectedEmployee ? (
          <div className="space-y-4">
            {modalError ? (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
                {modalError}
              </div>
            ) : null}

            {/* Active Grants List */}
            <div>
              <div className="text-xs font-semibold text-zinc-950 mb-2">
                Active Capability Grants
              </div>
              {selectedEmployee.grants.filter(
                (g) => !g.revokedAt && g.status !== 'REVOKED',
              ).length === 0 ? (
                <div className="p-3 rounded-lg bg-zinc-50 border border-zinc-200 text-xs text-zinc-500">
                  No explicit capability grants assigned to this employee.
                </div>
              ) : (
                <div className="divide-y divide-zinc-100 border border-zinc-200 rounded-lg">
                  {selectedEmployee.grants
                    .filter((g) => !g.revokedAt && g.status !== 'REVOKED')
                    .map((g) => (
                      <div
                        key={g.id}
                        className="px-3 py-2 flex items-center justify-between text-xs"
                      >
                        <div>
                          <span className="font-mono font-medium text-zinc-950">
                            {g.capability}
                          </span>
                          <span className="text-zinc-500 ml-2">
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
                          className="px-2 py-0.5 text-[11px] font-medium text-rose-700 hover:bg-rose-50 rounded-lg inline-flex items-center gap-1"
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
              className="pt-3 border-t border-zinc-200 space-y-3"
            >
              <div className="text-xs font-semibold text-zinc-950">
                Grant Additional Capability
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                    Capability
                  </label>
                  <select
                    value={capability}
                    onChange={(e) => setCapability(e.target.value)}
                    className="w-full h-8 px-2 text-xs bg-white border border-zinc-200 rounded-lg"
                  >
                    {CAPABILITIES.map((cap) => (
                      <option key={cap} value={cap}>
                        {cap}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                    Department Scope
                  </label>
                  <select
                    value={departmentScopeId}
                    onChange={(e) => setDepartmentScopeId(e.target.value)}
                    className="w-full h-8 px-2 text-xs bg-white border border-zinc-200 rounded-lg"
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
                  className="px-3 py-1.5 text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg inline-flex items-center gap-1 disabled:opacity-60"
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
