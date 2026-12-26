import { useQuery } from '@tanstack/react-query'
import { Link, useLocation, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useAuth } from '../features/auth/useAuth.js'
import { formatEmployeeDate } from '../features/employees/employeeUtils.js'
import { fetchEmployeeRecord } from '../shared/api/operationsApi.js'
import { adminKeys } from '../shared/api/queryKeys.js'
import { getRoleBasePath } from '../shared/config/navigation.js'
import { AssetStatusBadge, TicketStatusBadge } from '../shared/components/ItsmBadges.jsx'
import Skeleton from '../shared/components/Skeleton.jsx'
import ErrorState from '../shared/feedback/ErrorState.jsx'

export default function EmployeeRecordPage({ kind }) {
  const { recordId } = useParams()
  const { user } = useAuth()
  const location = useLocation()
  const basePath = getRoleBasePath(user.role)
  const employeeId = typeof location.state?.employeeId === 'string' ? location.state.employeeId : null
  const backPath = employeeId ? `${basePath}/employees/${encodeURIComponent(employeeId)}` : `${basePath}/employees`
  const query = useQuery({ queryKey: adminKeys.record(kind, recordId), queryFn: ({ signal }) => fetchEmployeeRecord(kind, recordId, { signal }) })
  const record = query.data?.record
  const isTicket = kind === 'tickets'
  const details = record ? isTicket ? [
    ['Title', record.title], ['Requested by', record.requester?.displayName || 'Unknown'],
    ['Assigned to', record.assignee?.displayName || 'Unassigned'], ['Department', record.departmentName],
    ['Priority', record.priority], ['Type', record.type?.replaceAll('_', ' ')],
    ['Submitted', formatEmployeeDate(record.submittedAt)], ['Updated', formatEmployeeDate(record.updatedAt)],
  ] : [
    ['Manufacturer', record.manufacturer], ['Model', record.model], ['Category', record.category],
    ['Serial number', record.serialNumber], ['Condition', record.condition], ['Department', record.departmentName],
    ['Location', record.locationName], ['Purchased', formatEmployeeDate(record.purchaseDate)], ['Warranty ends', formatEmployeeDate(record.warrantyEndDate)],
  ] : []

  return (
    <div className="space-y-5">
      <Link to={backPath} className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-950"><ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />{employeeId ? 'Back to Employee' : 'Back to Employees'}</Link>
      <section className="rounded-xl border border-zinc-200 bg-white p-5 sm:p-6">
        {query.isPending ? <div role="status" aria-label="Loading record" className="space-y-5"><Skeleton width="12rem" />{[0, 1, 2].map(index => <Skeleton key={index} height="3rem" />)}</div> : query.isError ? (
          <ErrorState title={query.error.status === 404 ? 'Record not found' : 'Unable to load record'} description={query.error.message} onRetry={() => query.refetch()} />
        ) : record ? <>
          <p className="text-[11px] text-zinc-500">{isTicket ? 'Ticket' : 'Asset'} · Administrative record</p>
          <div className="mt-2 flex flex-wrap items-center gap-3"><h1 className="text-xl font-semibold text-zinc-950">{isTicket ? record.reference : record.assetTag}</h1>{isTicket ? <TicketStatusBadge status={record.status} /> : <AssetStatusBadge status={record.status} />}</div>
          <dl className="mt-6 grid gap-6 border-t border-zinc-100 pt-6 sm:grid-cols-2 xl:grid-cols-3">
            {details.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-[11px] text-zinc-500">{label}</dt><dd className="mt-1.5 break-words text-xs font-medium text-zinc-950">{value || 'Not recorded'}</dd></div>)}
          </dl>
        </> : null}
      </section>
    </div>
  )
}
