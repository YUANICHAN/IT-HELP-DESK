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
  if (outcome === 'SUCCESS') return 'border-emerald-200 bg-emerald-50 text-emerald-700'
  if (outcome === 'DENIED') return 'border-amber-200 bg-amber-50 text-amber-700'
  return 'border-rose-200 bg-rose-50 text-rose-700'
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
    <section className="bg-white border border-zinc-200 rounded-xl p-4 min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
        <div>
          <h2 className="text-sm font-semibold text-zinc-950 tracking-tight">
            Security &amp; Governance Activity Log
          </h2>
          <p className="text-xs text-zinc-500 mt-1">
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
            className="h-8 rounded-lg border border-zinc-200 px-2 text-xs text-zinc-700 bg-white"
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
            className="h-8 rounded-lg border border-zinc-200 px-2 text-xs text-zinc-700 bg-white"
          >
            <option value="">All outcomes</option>
            {OUTCOMES.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </div>
      </div>

      {error ? (
        <div role="alert" className="mb-3 rounded border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
          {error.message || 'Unable to load audit history.'}
        </div>
      ) : null}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[690px] text-left text-xs bg-white">
          <thead className="text-[10px] uppercase tracking-wide text-zinc-500 border-b border-zinc-200">
            <tr>
              <th className="py-2 pr-3 text-[11px] font-medium uppercase tracking-wider text-zinc-500">Timestamp</th>
              <th className="py-2 pr-3 text-[11px] font-medium uppercase tracking-wider text-zinc-500">Actor</th>
              <th className="py-2 pr-3 text-[11px] font-medium uppercase tracking-wider text-zinc-500">Event</th>
              <th className="py-2 pr-3 text-[11px] font-medium uppercase tracking-wider text-zinc-500">Target user / department</th>
              <th className="py-2 pr-3 text-[11px] font-medium uppercase tracking-wider text-zinc-500">IP address</th>
              <th className="py-2 text-[11px] font-medium uppercase tracking-wider text-zinc-500">Outcome</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {isLoading ? (
              <tr><td className="py-5 text-zinc-500" colSpan="6">Loading audit events…</td></tr>
            ) : events.length ? events.map((event) => (
              <tr key={event.id}>
                <td className="py-2.5 pr-3 whitespace-nowrap text-zinc-500 font-mono">
                  {formatTimestamp(event.occurredAt)}
                </td>
                <td className="py-2.5 pr-3">
                  <div className="font-medium text-zinc-950">{event.actor?.displayName || 'System'}</div>
                  {event.actor?.department?.name ? (
                    <div className="text-[10px] text-zinc-500">{event.actor.department.name}</div>
                  ) : null}
                </td>
                <td className="py-2.5 pr-3">
                  <div className="font-medium text-zinc-950">{event.eventType.replaceAll('_', ' ')}</div>
                  <div className="text-[10px] text-zinc-500 font-mono">{event.category.replaceAll('_', ' ')}</div>
                </td>
                <td className="py-2.5 pr-3 text-zinc-700">
                  {event.targetUser?.displayName || event.targetDepartment?.name || '—'}
                </td>
                <td className="py-2.5 pr-3 font-mono text-zinc-500">{event.ipAddress || '—'}</td>
                <td className="py-2.5">
                  <span className={`inline-flex rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium ${outcomeClass(event.outcome)}`}>
                    {event.outcome}
                  </span>
                </td>
              </tr>
            )) : (
              <tr><td className="py-5 text-zinc-500" colSpan="6">No matching audit events.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {fullHistory ? (
        <div className="flex items-center justify-between border-t border-zinc-200 mt-2 pt-3 text-xs">
          <span className="text-zinc-500">
            {pagination?.total ?? 0} events · Page {pagination?.page ?? page} of {pagination?.pages ?? 0}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={page <= 1 || isLoading}
              className="rounded-lg border border-zinc-200 px-2.5 py-1 disabled:opacity-50"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => setPage((current) => current + 1)}
              disabled={isLoading || !pagination || page >= pagination.pages}
              className="rounded-lg border border-zinc-200 px-2.5 py-1 disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      ) : null}
    </section>
  )
}
