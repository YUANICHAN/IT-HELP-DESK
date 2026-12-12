import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchAdminAuditLogs } from '../../shared/api/operationsApi.js'
import { adminKeys } from '../../shared/api/queryKeys.js'

const CATEGORIES = ['AUTH', 'ACCESS_GRANT', 'CONFIG', 'REMOTE_SESSION']
const OUTCOMES = ['SUCCESS', 'FAILURE', 'DENIED']

function formatTimestamp(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Unknown time' : date.toLocaleString()
}

function outcomeClass(outcome) {
  if (outcome === 'SUCCESS') return 'bg-emerald-50 text-emerald-700'
  if (outcome === 'DENIED') return 'bg-amber-50 text-amber-700'
  return 'bg-red-50 text-red-700'
}

export default function AdminAuditLogPanel({ fullHistory = false }) {
  const [category, setCategory] = useState('')
  const [outcome, setOutcome] = useState('')
  const [page, setPage] = useState(1)
  const filters = {
    page,
    limit: fullHistory ? 25 : 8,
    ...(category ? { category } : {}),
    ...(outcome ? { outcome } : {}),
  }
  const { data, isLoading, error } = useQuery({
    queryKey: adminKeys.auditLogs(filters),
    queryFn: ({ signal }) => fetchAdminAuditLogs(filters, { signal }),
  })

  function updateFilter(setter, value) {
    setter(value)
    setPage(1)
  }

  const events = data?.events ?? []
  const pagination = data?.pagination

  return (
    <section className="bg-white border border-[#E7EAF0] rounded-[7px] p-4 min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
        <div>
          <h2 className="text-sm font-semibold text-[#172033]">
            Security &amp; Governance Activity Log
          </h2>
          <p className="text-xs text-[#667085] mt-1">
            Read-only authentication and governance events.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="sr-only" htmlFor="audit-category">Event category</label>
          <select
            id="audit-category"
            aria-label="Filter audit category"
            value={category}
            onChange={(event) => updateFilter(setCategory, event.target.value)}
            className="h-8 rounded border border-[#E7EAF0] px-2 text-xs text-[#344054] bg-white"
          >
            <option value="">All categories</option>
            {CATEGORIES.map((item) => <option key={item} value={item}>{item.replace('_', ' ')}</option>)}
          </select>
          <label className="sr-only" htmlFor="audit-outcome">Event outcome</label>
          <select
            id="audit-outcome"
            aria-label="Filter audit outcome"
            value={outcome}
            onChange={(event) => updateFilter(setOutcome, event.target.value)}
            className="h-8 rounded border border-[#E7EAF0] px-2 text-xs text-[#344054] bg-white"
          >
            <option value="">All outcomes</option>
            {OUTCOMES.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </div>
      </div>

      {error ? (
        <div role="alert" className="mb-3 rounded border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {error.message || 'Unable to load audit history.'}
        </div>
      ) : null}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[690px] text-left text-xs">
          <thead className="text-[10px] uppercase tracking-wide text-[#667085] border-b border-[#E7EAF0]">
            <tr>
              <th className="py-2 pr-3 font-semibold">Timestamp</th>
              <th className="py-2 pr-3 font-semibold">Actor</th>
              <th className="py-2 pr-3 font-semibold">Event</th>
              <th className="py-2 pr-3 font-semibold">Target user / department</th>
              <th className="py-2 pr-3 font-semibold">IP address</th>
              <th className="py-2 font-semibold">Outcome</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0F2F5]">
            {isLoading ? (
              <tr><td className="py-5 text-[#667085]" colSpan="6">Loading audit events…</td></tr>
            ) : events.length ? events.map((event) => (
              <tr key={event.id}>
                <td className="py-2.5 pr-3 whitespace-nowrap text-[#667085]">
                  {formatTimestamp(event.occurredAt)}
                </td>
                <td className="py-2.5 pr-3">
                  <div className="font-medium text-[#172033]">{event.actor?.displayName || 'System'}</div>
                  {event.actor?.department?.name ? (
                    <div className="text-[10px] text-[#667085]">{event.actor.department.name}</div>
                  ) : null}
                </td>
                <td className="py-2.5 pr-3">
                  <div className="font-medium text-[#172033]">{event.eventType.replaceAll('_', ' ')}</div>
                  <div className="text-[10px] text-[#667085]">{event.category.replaceAll('_', ' ')}</div>
                </td>
                <td className="py-2.5 pr-3 text-[#344054]">
                  {event.targetUser?.displayName || event.targetDepartment?.name || '—'}
                </td>
                <td className="py-2.5 pr-3 font-mono text-[#667085]">{event.ipAddress || '—'}</td>
                <td className="py-2.5">
                  <span className={`inline-flex rounded px-1.5 py-0.5 text-[10px] font-semibold ${outcomeClass(event.outcome)}`}>
                    {event.outcome}
                  </span>
                </td>
              </tr>
            )) : (
              <tr><td className="py-5 text-[#667085]" colSpan="6">No matching audit events.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {fullHistory ? (
        <div className="flex items-center justify-between border-t border-[#E7EAF0] mt-2 pt-3 text-xs">
          <span className="text-[#667085]">
            {pagination?.total ?? 0} events · Page {pagination?.page ?? page} of {pagination?.pages ?? 0}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={page <= 1 || isLoading}
              className="rounded border border-[#E7EAF0] px-2.5 py-1 disabled:opacity-50"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => setPage((current) => current + 1)}
              disabled={isLoading || !pagination || page >= pagination.pages}
              className="rounded border border-[#E7EAF0] px-2.5 py-1 disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      ) : null}
    </section>
  )
}
