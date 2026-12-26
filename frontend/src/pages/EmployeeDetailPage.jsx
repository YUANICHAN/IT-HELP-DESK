import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Ticket, Laptop, Shield, History } from 'lucide-react'
import { useAuth } from '../features/auth/useAuth.js'
import EmployeeManagementDialogs from '../features/employees/EmployeeManagementDialogs.jsx'
import { EmployeeAvatar, EmployeeRoleBadge, EmployeeStatusBadge } from '../features/employees/employeePresentation.jsx'
import { activeGrants, canResetEmployeePassword, formatEmployeeDate } from '../features/employees/employeeUtils.js'
import { fetchEmployee, fetchEmployeeTab } from '../shared/api/operationsApi.js'
import { adminKeys } from '../shared/api/queryKeys.js'
import { getRoleBasePath, normalizeRole } from '../shared/config/navigation.js'
import Button from '../shared/components/Button.jsx'
import Skeleton from '../shared/components/Skeleton.jsx'
import Pagination from '../shared/components/Pagination.jsx'
import { AssetStatusBadge, TicketStatusBadge, PriorityBadge } from '../shared/components/ItsmBadges.jsx'
import EmptyState from '../shared/feedback/EmptyState.jsx'
import ErrorState from '../shared/feedback/ErrorState.jsx'

const TABS = [{ id: 'overview', label: 'Overview' }, { id: 'tickets', label: 'Tickets' }, { id: 'assets', label: 'Assigned Assets' }, { id: 'activity', label: 'Activity Log' }]
const cellClass = 'px-5 py-3 text-xs text-zinc-700'

function LoadingContent({ label }) {
  return <div role="status" aria-label={label} className="space-y-5 p-6"><Skeleton width="12rem" height="1.25rem" />{Array.from({ length: 4 }, (_, index) => <Skeleton key={index} height="2.5rem" />)}</div>
}

function Overview({ employee }) {
  const details = [
    ['Department', employee.departmentName || 'Unassigned'], ['System role', normalizeRole(employee.role)],
    ['Email address', employee.email], ['Account status', employee.status === 'ACTIVE' ? 'Active' : employee.status === 'DISABLED' ? 'Inactive' : 'Invited'],
    ['Employee number', employee.employeeNumber || 'Not provided'], ['Phone', employee.phone || 'Not provided'],
    ['Created', formatEmployeeDate(employee.createdAt)], ['Last sign-in', formatEmployeeDate(employee.lastLoginAt, 'Never signed in')],
  ]
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: 'Open Tickets', value: employee.openTicketsCount ?? 0, Icon: Ticket },
          { label: 'Assigned Assets', value: employee.assignedAssetsCount ?? 0, Icon: Laptop },
          { label: 'Capabilities', value: activeGrants(employee).length, Icon: Shield },
        ].map(({ label, value, Icon }) => (
          <div key={label} className="flex items-center justify-between rounded-xl border border-zinc-200 bg-white p-5">
            <div><p className="text-xs text-zinc-500">{label}</p><p className="mt-2 text-2xl font-semibold tracking-tight text-zinc-950">{value}</p></div>
            <Icon className="h-5 w-5 text-zinc-400" aria-hidden="true" />
          </div>
        ))}
      </div>
      <section className="rounded-xl border border-zinc-200 bg-white p-5 sm:p-6" aria-label="Profile information">
        <h2 className="text-sm font-semibold text-zinc-950">Profile information</h2>
        <dl className="mt-5 grid gap-x-12 gap-y-6 sm:grid-cols-2 xl:grid-cols-4">
          {details.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-[11px] text-zinc-500">{label}</dt><dd className="mt-1.5 break-words text-xs font-medium text-zinc-950">{value}</dd></div>)}
        </dl>
      </section>
    </div>
  )
}

function EmployeeTab({ employee, tab, basePath }) {
  const [page, setPage] = useState(1)
  const navigate = useNavigate()
  const filters = { page, limit: 20 }
  const query = useQuery({
    queryKey: adminKeys.employeeTab(employee.id, tab, filters),
    queryFn: ({ signal }) => fetchEmployeeTab(employee.id, tab, filters, { signal }),
  })
  if (query.isPending) return <div className="rounded-xl border border-zinc-200 bg-white"><LoadingContent label={`Loading ${TABS.find(item => item.id === tab).label.toLowerCase()}`} /></div>
  if (query.isError) return <div className="rounded-xl border border-zinc-200 bg-white"><ErrorState title="Unable to load this tab" description={query.error.message} onRetry={() => query.refetch()} /></div>
  const data = query.data
  const rows = tab === 'activity' ? data.events || [] : data[tab] || []
  const empty = { tickets: ['No tickets', Ticket], assets: ['No assigned assets', Laptop], activity: ['No activity yet', History] }
  const pagination = data.pagination
  function rowClick(event, path) {
    if (!event.target.closest('a,button')) navigate(path, { state: { employeeId: employee.id } })
  }

  return (
    <section className="overflow-hidden rounded-xl border border-zinc-200 bg-white" aria-label={TABS.find(item => item.id === tab).label}>
      {!rows.length ? <EmptyState title={empty[tab][0]} icon={empty[tab][1]} /> : tab === 'activity' ? (
        <ol className="divide-y divide-zinc-100 px-5 sm:px-6">
          {rows.map(event => (
            <li key={event.id} className="flex gap-4 py-5">
              <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-zinc-300" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-xs font-medium text-zinc-950">{event.eventType.replaceAll('_', ' ').toLowerCase().replace(/^./, character => character.toUpperCase())}</p>
                  <time dateTime={event.occurredAt} className="text-[11px] text-zinc-500">{formatEmployeeDate(event.occurredAt)}</time>
                </div>
                <p className="mt-1 text-[11px] text-zinc-500">{event.actor?.displayName || 'System'}{event.capability ? ` · ${event.capability.replaceAll('_', ' ')}` : ''}{event.outcome && event.outcome !== 'SUCCESS' ? ` · ${event.outcome.toLowerCase()}` : ''}</p>
                {event.ticket ? <Link to={`${basePath}/tickets/${event.ticket.id}`} state={{ employeeId: employee.id }} className="mt-2 inline-block text-[11px] text-zinc-700 underline-offset-4 hover:underline">{event.ticket.reference}</Link> : null}
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead><tr className="border-b border-zinc-200 bg-zinc-50">{(tab === 'tickets' ? ['Ticket', 'Status', 'Priority', 'Relationship', 'Submitted'] : ['Asset tag', 'Model', 'Category', 'Status', 'Assigned']).map(label => <th key={label} scope="col" className="whitespace-nowrap px-5 py-3 text-[11px] font-medium tracking-wider text-zinc-500 uppercase">{label}</th>)}</tr></thead>
            <tbody className="divide-y divide-zinc-100">
              {rows.map(record => {
                const path = `${basePath}/${tab === 'tickets' ? 'tickets' : 'assets'}/${record.id}`
                return (
                  <tr key={record.id} className="group cursor-pointer transition-colors hover:bg-zinc-50" onClick={event => rowClick(event, path)}>
                    <td className={cellClass}><Link to={path} state={{ employeeId: employee.id }} onClick={event => event.stopPropagation()} className="font-medium text-zinc-950 underline-offset-4 group-hover:underline">{tab === 'tickets' ? record.reference : record.assetTag}</Link>{tab === 'tickets' ? <p className="mt-1 min-w-48 text-zinc-500">{record.title}</p> : null}</td>
                    {tab === 'tickets' ? <>
                      <td className={cellClass}><TicketStatusBadge status={record.status} /></td>
                      <td className={cellClass}><PriorityBadge priority={record.priority} /></td>
                      <td className={`${cellClass} whitespace-nowrap`}>{record.requester?.id === employee.id && record.assignee?.id === employee.id ? 'Requested & assigned' : record.requester?.id === employee.id ? 'Requested' : 'Assigned'}</td>
                      <td className={`${cellClass} whitespace-nowrap`}>{formatEmployeeDate(record.submittedAt)}</td>
                    </> : <>
                      <td className={cellClass}>{[record.manufacturer, record.model].filter(Boolean).join(' ') || 'Not specified'}</td>
                      <td className={cellClass}>{record.category?.replaceAll('_', ' ') || '—'}</td>
                      <td className={cellClass}><AssetStatusBadge status={record.status} /></td>
                      <td className={`${cellClass} whitespace-nowrap`}>{formatEmployeeDate(record.assignedAt)}</td>
                    </>}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      {pagination && (pagination.totalPages > 1 || page > 1) ? <div className="border-t border-zinc-200 px-5 pb-4"><Pagination label={`${tab} pagination`} page={page} onPageChange={setPage} pageSize={pagination.pageSize} totalItems={pagination.totalItems} totalPages={pagination.totalPages} /></div> : null}
    </section>
  )
}

export default function EmployeeDetailPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const basePath = getRoleBasePath(user.role)
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedTab = searchParams.get('tab')
  const tab = TABS.some(item => item.id === requestedTab) ? requestedTab : 'overview'
  const [mode, setMode] = useState(null)
  const query = useQuery({ queryKey: adminKeys.employee(id), queryFn: ({ signal }) => fetchEmployee(id, { signal }) })
  const employee = query.data?.employee

  function selectTab(next) {
    const params = new URLSearchParams(searchParams)
    if (next === 'overview') params.delete('tab')
    else params.set('tab', next)
    setSearchParams(params, { replace: true })
  }

  return (
    <div className="space-y-5">
      <Link to={`${basePath}/employees`} className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-950"><ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />Back to Employees</Link>
      {query.isPending ? <div className="rounded-xl border border-zinc-200 bg-white"><LoadingContent label="Loading employee profile" /></div> : query.isError ? (
        <div className="rounded-xl border border-zinc-200 bg-white"><ErrorState title={query.error.status === 404 ? 'Employee not found' : 'Unable to load employee'} description={query.error.status === 404 ? 'This employee is unavailable or no longer belongs to this organization.' : query.error.message} onRetry={() => query.refetch()} /></div>
      ) : employee ? (
        <>
          <header className="flex flex-col justify-between gap-6 rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 xl:flex-row xl:items-center">
            <div className="flex min-w-0 items-center gap-4">
              <EmployeeAvatar key={employee.id} employee={employee} large />
              <div className="min-w-0">
                <h1 className="break-words text-xl font-semibold tracking-tight text-zinc-950">{employee.displayName}</h1>
                <p className="mt-1 break-all text-xs text-zinc-500">{employee.email}</p>
                <div className="mt-3 flex flex-wrap items-center gap-2"><span className="text-xs text-zinc-500">{employee.departmentName || 'Unassigned'}</span><EmployeeRoleBadge role={employee.role} /><EmployeeStatusBadge status={employee.status} /></div>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <Button variant="secondary" onClick={() => setMode('edit')}>Edit</Button>
              {canResetEmployeePassword(employee, user) ? <Button variant="secondary" onClick={() => setMode('reset')}>Reset Password</Button> : null}
              <Button variant="secondary" onClick={() => setMode('permissions')}>Manage Permissions ({activeGrants(employee).length})</Button>
            </div>
          </header>
          <div role="tablist" aria-label="Employee information" className="flex overflow-x-auto border-b border-zinc-200">
            {TABS.map((item, index) => <button key={item.id} type="button" role="tab" id={`employee-tab-${item.id}`} aria-selected={tab === item.id} aria-controls="employee-tab-panel" tabIndex={tab === item.id ? 0 : -1}
              onClick={() => selectTab(item.id)} onKeyDown={event => {
                let next
                if (event.key === 'ArrowRight') next = (index + 1) % TABS.length
                if (event.key === 'ArrowLeft') next = (index - 1 + TABS.length) % TABS.length
                if (event.key === 'Home') next = 0
                if (event.key === 'End') next = TABS.length - 1
                if (next !== undefined) { event.preventDefault(); selectTab(TABS[next].id); document.getElementById(`employee-tab-${TABS[next].id}`)?.focus() }
              }} className={`shrink-0 border-b-2 px-4 py-3 text-xs font-medium transition-colors ${tab === item.id ? 'border-zinc-950 text-zinc-950' : 'border-transparent text-zinc-500 hover:text-zinc-950'}`}>{item.label}</button>)}
          </div>
          <div role="tabpanel" id="employee-tab-panel" aria-labelledby={`employee-tab-${tab}`} tabIndex={0}>
            {tab === 'overview' ? <Overview employee={employee} /> : <EmployeeTab key={`${id}:${tab}`} employee={employee} tab={tab} basePath={basePath} />}
          </div>
          {mode ? <EmployeeManagementDialogs key={`${employee.id}:${mode}`} employee={employee} departments={query.data.departments || []} mode={mode} onClose={() => setMode(null)} /> : null}
        </>
      ) : null}
    </div>
  )
}
