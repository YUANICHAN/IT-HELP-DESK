import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { Search } from 'lucide-react'
import { useAuth } from '../features/auth/useAuth.js'
import EmployeeActionsMenu from '../features/employees/EmployeeActionsMenu.jsx'
import EmployeeManagementDialogs from '../features/employees/EmployeeManagementDialogs.jsx'
import { EmployeeAvatar, EmployeeRoleBadge, EmployeeStatusBadge } from '../features/employees/employeePresentation.jsx'
import { fetchDirectory } from '../shared/api/operationsApi.js'
import { adminKeys } from '../shared/api/queryKeys.js'
import { getRoleBasePath, ROLES, normalizeRole } from '../shared/config/navigation.js'
import Skeleton from '../shared/components/Skeleton.jsx'
import ErrorState from '../shared/feedback/ErrorState.jsx'

export default function EmployeesPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const basePath = getRoleBasePath(user?.role)
  const isAdmin = normalizeRole(user?.role) === ROLES.ADMIN
  const [deptFilter, setDeptFilter] = useState('ALL')
  const [search, setSearch] = useState('')
  const [action, setAction] = useState(null)
  const directory = useQuery({
    queryKey: adminKeys.directory(),
    queryFn: ({ signal }) => fetchDirectory({ signal }),
    enabled: isAdmin,
  })
  const employees = directory.data?.employees || []
  const departments = directory.data?.departments || []
  const selectedEmployee = employees.find(employee => employee.id === action?.userId)
  const filtered = employees.filter(employee => {
    if (deptFilter !== 'ALL' && employee.departmentId !== deptFilter) return false
    return [employee.displayName, employee.email, employee.title, employee.departmentName].some(value =>
      (value || '').toLowerCase().includes(search.trim().toLowerCase()),
    )
  })

  function openProfile(event, path) {
    if (event.target.closest('a, button, [role="menu"]')) return
    navigate(path)
  }

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-base font-semibold tracking-tight text-zinc-950">Employees &amp; Departments</h1>
        <p className="mt-1 text-xs text-zinc-500">People, account access, and department assignments.</p>
      </header>
      {!isAdmin ? (
        <p className="rounded-xl border border-zinc-200 bg-white p-6 text-xs text-zinc-500">Corporate directory and access administration is restricted to Administrator accounts.</p>
      ) : directory.isError ? (
        <div className="rounded-xl border border-zinc-200 bg-white"><ErrorState title="Unable to load employees" description={directory.error.message} onRetry={() => directory.refetch()} /></div>
      ) : (
        <>
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-zinc-200 bg-white p-3 sm:flex-row sm:items-center">
            <div className="flex flex-wrap gap-1.5" aria-label="Filter by department">
              {[{ id: 'ALL', name: `All (${employees.length})` }, ...departments].map(department => (
                <button key={department.id} type="button" onClick={() => setDeptFilter(department.id)} aria-pressed={deptFilter === department.id}
                  className={`rounded-lg border px-3 py-1 text-xs font-medium transition-colors ${deptFilter === department.id ? 'border-zinc-900 bg-zinc-900 text-white' : 'border-zinc-200 bg-zinc-50 text-zinc-500 hover:text-zinc-950'}`}>
                  {department.name}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-64 sm:shrink-0">
              <Search className="absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" aria-hidden="true" />
              <input type="search" value={search} onChange={event => setSearch(event.target.value)} aria-label="Search employees" placeholder="Search employees"
                className="h-9 w-full rounded-lg border border-zinc-200 bg-zinc-50 pr-3 pl-8 text-xs focus:border-zinc-900 focus:bg-white focus:outline-none" />
            </div>
          </div>
          <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50">
                    {['Employee', 'Department', 'System Role', 'Assigned Assets', 'Open Tickets', 'Account Status', 'Actions'].map(label =>
                      <th key={label} scope="col" className={`whitespace-nowrap px-3.5 py-3 text-[11px] font-medium tracking-wider text-zinc-500 uppercase ${label === 'Actions' ? 'text-right' : ''}`}>{label}</th>,
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {directory.isPending ? Array.from({ length: 5 }, (_, index) => (
                    <tr key={index} aria-label="Loading employee">{Array.from({ length: 7 }, (_, cell) => <td key={cell} className="px-3.5 py-4"><Skeleton width={cell === 0 ? '9rem' : '4rem'} /></td>)}</tr>
                  )) : !filtered.length ? (
                    <tr><td colSpan={7} className="py-14 text-center text-zinc-500">{employees.length ? 'No employees match your search.' : 'No employees yet.'}</td></tr>
                  ) : filtered.map(employee => {
                    const path = `${basePath}/employees/${employee.id}`
                    return (
                      <tr key={employee.id} tabIndex={0} className="group cursor-pointer hover:bg-zinc-50 transition-colors"
                        onClick={event => openProfile(event, path)}
                        onKeyDown={event => { if (event.target === event.currentTarget && ['Enter', ' '].includes(event.key)) { event.preventDefault(); navigate(path) } }}>
                        <td className="whitespace-nowrap px-3.5 py-3">
                          <div className="flex items-center gap-2.5">
                            <EmployeeAvatar employee={employee} />
                            <div>
                              <Link to={path} onClick={event => event.stopPropagation()} className="font-semibold text-zinc-950 underline-offset-4 group-hover:underline hover:underline">{employee.displayName}</Link>
                              <p className="mt-0.5 text-[11px] text-zinc-500">{employee.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-3 text-zinc-950">{employee.departmentName || 'Unassigned'}</td>
                        <td className="px-3.5 py-3"><EmployeeRoleBadge role={employee.role} /></td>
                        <td className="px-3.5 py-3 font-mono tabular-nums text-zinc-950">{employee.assignedAssetsCount ?? 0}</td>
                        <td className="px-3.5 py-3 font-mono tabular-nums text-zinc-950">{employee.openTicketsCount ?? 0}</td>
                        <td className="px-3.5 py-3"><EmployeeStatusBadge status={employee.status} /></td>
                        <td className="px-3.5 py-3 text-right">
                          <EmployeeActionsMenu employee={employee} currentUser={user} profilePath={path} onAction={mode => setAction({ userId: employee.id, mode })} />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
      {isAdmin && selectedEmployee ? <EmployeeManagementDialogs key={`${selectedEmployee.id}:${action.mode}`} employee={selectedEmployee} departments={departments} mode={action.mode} onClose={() => setAction(null)} /> : null}
    </div>
  )
}
