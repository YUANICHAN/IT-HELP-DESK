import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useLocation, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  ExternalLink,
  Maximize2,
  Minimize2,
  Minus,
  Monitor,
  Play,
  UserCheck,
  X,
} from 'lucide-react'
import { useAuth } from '../features/auth/useAuth.js'
import TicketConversation from '../features/tickets/TicketConversation.jsx'
import UserAvatar from '../shared/components/UserAvatar.jsx'
import {
  fetchTicketComments,
  fetchTicketDetail,
  fetchTicketEvents,
  runTicketCommand,
  startRemoteSupportSession,
} from '../shared/api/ticketsApi.js'
import { ticketKeys } from '../shared/api/queryKeys.js'
import { useToast } from '../shared/feedback/useToast.js'
import { isTicketHistoryEvent } from '../shared/utils/ticketActivity.js'
import { ROLES, getRoleBasePath, normalizeRole } from '../shared/config/navigation.js'
import {
  AssetStatusBadge,
  PriorityBadge,
  TicketStatusBadge,
} from '../shared/components/ItsmBadges.jsx'

function recordedPerson(person, people) {
  const id = typeof person === 'string' ? person : person?.id
  if (!id && !person?.displayName) return null
  const knownPerson = people.find((candidate) => candidate?.id === id)
  return {
    id,
    displayName: person?.displayName || knownPerson?.displayName || 'User unavailable',
    avatarUrl: person?.avatarUrl || person?.profilePictureUrl || knownPerson?.avatarUrl || knownPerson?.profilePictureUrl,
  }
}

function TicketAttribution({ label, person, occurredAt }) {
  const date = occurredAt ? new Date(occurredAt) : null
  const validDate = date && !Number.isNaN(date.getTime())
  return (
    <div>
      <dt className="mb-1.5 text-[11px] text-zinc-500">{label}</dt>
      <dd className="flex items-center gap-2">
        {person ? <UserAvatar name={person.displayName} avatarUrl={person.avatarUrl} /> : null}
        <div className="min-w-0">
          <div className="text-xs font-medium text-zinc-950">{person?.displayName || 'Not recorded'}</div>
          {validDate ? (
            <time dateTime={date.toISOString()} className="mt-0.5 block font-mono text-[10px] text-zinc-500">{date.toLocaleString()}</time>
          ) : null}
        </div>
      </dd>
    </div>
  )
}

export default function TicketDetailsPage() {
  const { ticketId } = useParams()
  const location = useLocation()
  const { user } = useAuth()
  const { showToast } = useToast()
  const queryClient = useQueryClient()

  const normalizedRole = normalizeRole(user?.role)
  const basePath = getRoleBasePath(user?.role, location.pathname)
  const isStaffOrAdmin =
    normalizedRole === ROLES.ADMIN || normalizedRole === ROLES.TECHNICIAN

  const [composerMode, setComposerMode] = useState('PUBLIC')
  const [replyText, setReplyText] = useState('')
  const [resolveOpen, setResolveOpen] = useState(false)
  const [resolutionSummary, setResolutionSummary] = useState('')
  const [resolutionCode, setResolutionCode] = useState('FIXED')
  const [remoteSession, setRemoteSession] = useState(null)
  const [pendingRemoteAssetId, setPendingRemoteAssetId] = useState('')
  const [remoteWindowMode, setRemoteWindowMode] = useState('normal')
  const [lastExpandedMode, setLastExpandedMode] = useState('normal')
  const [remoteWindowTicketId, setRemoteWindowTicketId] = useState(ticketId)

  if (remoteWindowTicketId !== ticketId) {
    setRemoteWindowTicketId(ticketId)
    setRemoteWindowMode('normal')
    setLastExpandedMode('normal')
    setRemoteSession(null)
  }

  useEffect(() => {
    if (remoteSession?.ticketId !== ticketId || remoteWindowMode !== 'maximized') return undefined

    function handleRemoteEscape(event) {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      setRemoteWindowMode('normal')
      setLastExpandedMode('normal')
    }

    document.addEventListener('keydown', handleRemoteEscape)
    return () => document.removeEventListener('keydown', handleRemoteEscape)
  }, [remoteSession?.ticketId, remoteWindowMode, ticketId])

  const ticketQuery = useQuery({
    queryKey: ticketKeys.detail(ticketId),
    queryFn: ({ signal }) => fetchTicketDetail(ticketId, { signal }),
    enabled: Boolean(ticketId),
  })

  const commentsQuery = useQuery({
    queryKey: ticketKeys.comments(ticketId, { page: 1, limit: 100 }),
    queryFn: ({ signal }) =>
      fetchTicketComments(ticketId, { page: 1, limit: 100 }, { signal }),
    enabled: Boolean(ticketId),
  })

  const eventsQuery = useQuery({
    queryKey: ticketKeys.events(ticketId, { page: 1, limit: 50 }),
    queryFn: ({ signal }) =>
      fetchTicketEvents(ticketId, { page: 1, limit: 50 }, { signal }),
    enabled: Boolean(ticketId),
  })

  const ticket = ticketQuery.data
  const events = (eventsQuery.data?.events ?? []).filter(isTicketHistoryEvent)

  function invalidateTicketCaches() {
    queryClient.invalidateQueries({ queryKey: ticketKeys.detail(ticketId) })
    queryClient.invalidateQueries({ queryKey: ticketKeys.lists() })
    queryClient.invalidateQueries({ queryKey: ticketKeys.queues() })
  }

  const commandMutation = useMutation({
    mutationFn: ({ action, body }) => runTicketCommand(ticketId, action, body),
    onSuccess: (_data, variables) => {
      invalidateTicketCaches()
      if (variables.action === 'comment') {
        setReplyText('')
        showToast('Update posted.')
      } else if (variables.action === 'resolve') {
        setResolveOpen(false)
        setResolutionSummary('')
        showToast('Ticket marked as resolved.')
      } else {
        showToast(`Ticket updated (${variables.action}).`)
      }
    },
    onError: (err) => {
      showToast(err?.message || 'Unable to update ticket.', { tone: 'danger' })
    },
  })

  const remoteSessionMutation = useMutation({
    mutationFn: (assetId) => startRemoteSupportSession(ticketId, assetId),
    onMutate: (assetId) => {
      setPendingRemoteAssetId(assetId || '')
      return { ticketId }
    },
    onSuccess: (session, _assetId, context) => {
      setRemoteWindowMode('normal')
      setLastExpandedMode('normal')
      setRemoteSession({ ...session, ticketId: context.ticketId })
    },
    onError: (err) => {
      showToast(err?.message || 'Unable to start remote support session.', {
        tone: 'danger',
      })
    },
    onSettled: () => {
      setPendingRemoteAssetId('')
    },
  })

  function closeRemoteSession() {
    setRemoteSession(null)
    setRemoteWindowMode('normal')
    setLastExpandedMode('normal')
  }

  function handlePostReply(e) {
    e.preventDefault()
    if (!replyText.trim() || ticket == null) return
    commandMutation.mutate({
      action: 'comment',
      body: {
        expectedVersion: ticket.version,
        body: replyText.trim(),
        visibility: isStaffOrAdmin ? composerMode : 'PUBLIC',
      },
    })
  }

  function handleResolveSubmit(e) {
    e.preventDefault()
    if (!resolutionSummary.trim() || ticket == null) return
    commandMutation.mutate({
      action: 'resolve',
      body: {
        expectedVersion: ticket.version,
        summary: resolutionSummary.trim(),
        resolutionCode,
      },
    })
  }

  if (ticketQuery.isLoading) {
    return <div className="p-6 text-xs text-zinc-500">Loading ticket details…</div>
  }

  if (ticketQuery.error || !ticket) {
    return (
      <div className="p-4 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
        {ticketQuery.error?.message || 'Ticket was not found.'}
      </div>
    )
  }

  const activeCycle = ticket.slaCycles?.find(
    (c) => c.cycleNumber === ticket.slaCycleNumber,
  )
  const knownPeople = [ticket.requester, ticket.assignee, user, ...events.map((event) => event.actor)]
  const resolver = recordedPerson(ticket.resolution?.resolvedByUser || ticket.resolution?.resolvedBy, knownPeople)
  const closer = recordedPerson(ticket.closedBy, knownPeople)
  const isClosed = ticket.status === 'CLOSED'

  return (
    <div>
      {/* Header */}
      <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Link
            to={`${basePath}/tickets`}
            aria-label="Back to tickets"
            title="Back to tickets"
            className="p-1.5 bg-white border border-zinc-200 rounded-lg text-zinc-500 hover:text-zinc-950 hover:bg-zinc-50 no-underline"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-zinc-900 font-mono tabular-nums bg-zinc-50 border border-zinc-200 px-2 py-0.5 rounded-md">
                {ticket.reference}
              </span>
              <TicketStatusBadge status={ticket.status} />
              <PriorityBadge priority={ticket.priority} />
            </div>
            <h1 className="text-base sm: font-semibold text-zinc-950 mt-1 tracking-tight">
              {ticket.title}
            </h1>
          </div>
        </div>

        {/* Workflow Command Buttons */}
        <div className="flex items-center gap-2 flex-wrap self-start sm:self-auto">
          {isStaffOrAdmin && !ticket.assignee && ticket.status !== 'CLOSED' && ticket.status !== 'CANCELLED' ? (
            <button
              type="button"
              disabled={commandMutation.isPending}
              onClick={() =>
                commandMutation.mutate({
                  action: 'claim',
                  body: { expectedVersion: ticket.version },
                })
              }
              className="px-3 py-1.5 text-xs font-medium bg-white border border-zinc-200 hover:bg-zinc-50 text-zinc-950 rounded-lg inline-flex items-center gap-1.5"
            >
              <UserCheck className="w-3.5 h-3.5 text-zinc-900" />
              Claim Ticket
            </button>
          ) : null}

          {isStaffOrAdmin &&
          ticket.assignee &&
          ['OPEN', 'ASSIGNED', 'TRIAGED', 'NEW'].includes(ticket.status) ? (
            <button
              type="button"
              disabled={commandMutation.isPending}
              onClick={() =>
                commandMutation.mutate({
                  action: 'start',
                  body: { expectedVersion: ticket.version },
                })
              }
              className="px-3 py-1.5 text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg inline-flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5" />
              Start Work
            </button>
          ) : null}

          {isStaffOrAdmin && ticket.status === 'IN_PROGRESS' ? (
            <button
              type="button"
              disabled={commandMutation.isPending}
              onClick={() => setResolveOpen((prev) => !prev)}
              className="px-3.5 py-1.5 text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg inline-flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Resolve Ticket
            </button>
          ) : null}

          {ticket.status === 'RESOLVED' ? (
            <button
              type="button"
              disabled={commandMutation.isPending}
              onClick={() =>
                commandMutation.mutate({
                  action: 'close',
                  body: { expectedVersion: ticket.version },
                })
              }
              className="px-3.5 py-1.5 text-xs font-medium bg-zinc-950 hover:bg-zinc-800 text-white rounded-lg inline-flex items-center gap-1.5"
            >
              Confirm &amp; Close
            </button>
          ) : null}
        </div>
      </div>

      {/* Inline Resolution Drawer */}
      {resolveOpen ? (
        <form
          onSubmit={handleResolveSubmit}
          className="mb-5 bg-zinc-50 border border-emerald-200 rounded-xl p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-emerald-900 text-sm tracking-tight">
              Complete Ticket Resolution
            </h2>
            <button
              type="button"
              onClick={() => setResolveOpen(false)}
              className="text-xs text-zinc-500 hover:text-zinc-950"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-950 mb-1">
                Resolution Code
              </label>
              <select
                value={resolutionCode}
                onChange={(e) => setResolutionCode(e.target.value)}
                className="w-full h-8 px-2.5 text-xs bg-white border border-zinc-200 rounded-lg"
              >
                <option value="FIXED">Fixed</option>
                <option value="WORKAROUND">Workaround Provided</option>
                <option value="FULFILLED">Service Request Fulfilled</option>
                <option value="NO_FAULT_FOUND">No Fault Found</option>
                <option value="DUPLICATE">Duplicate</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-zinc-950 mb-1">
                Resolution Summary *
              </label>
              <input
                type="text"
                required
                value={resolutionSummary}
                onChange={(e) => setResolutionSummary(e.target.value)}
                placeholder="Describe the root cause and fix applied..."
                className="w-full h-8 px-2.5 text-xs bg-white border border-zinc-200 rounded-lg"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={commandMutation.isPending}
              className="px-3.5 py-1.5 text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg"
            >
              {commandMutation.isPending ? 'Resolving…' : 'Submit Resolution'}
            </button>
          </div>
        </form>
      ) : null}

      {/* Two-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        {/* Main Column */}
        <div className="lg:col-span-2 space-y-4">
          {/* Request Description Card */}
          <div className="bg-white border border-zinc-200 rounded-xl p-4 sm:p-5">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-zinc-200">
              <div className="flex items-center gap-2.5">
                <UserAvatar name={ticket.requester?.displayName || 'Requester'} avatarUrl={ticket.requester?.avatarUrl} profilePictureUrl={ticket.requester?.profilePictureUrl} />
                <div>
                  <div className="text-xs font-semibold text-zinc-950">
                    {ticket.requester?.displayName || 'Requester'}
                  </div>
                  <div className="text-[11px] text-zinc-500 font-mono">
                    {ticket.requesterDepartment?.name || 'Department'} &bull; Submitted{' '}
                    {new Date(ticket.submittedAt).toLocaleString()}
                  </div>
                </div>
              </div>
              <span className="text-[11px] text-zinc-400">
                {ticket.service?.name || ticket.type}
              </span>
            </div>

            <p className="text-sm text-zinc-950 leading-relaxed whitespace-pre-line">
              {ticket.description}
            </p>

            {ticket.resolution ? (
              <div className="mt-4 p-3 rounded-lg bg-zinc-50 border border-emerald-200 text-xs">
                <div className="font-semibold text-emerald-900">
                  Resolution ({ticket.resolution.code})
                </div>
                <p className="text-emerald-800 mt-1">{ticket.resolution.summary}</p>
              </div>
            ) : null}
          </div>

          <TicketConversation
            key={ticket.id}
            ticket={ticket}
            user={user}
            commentsQuery={commentsQuery}
            isStaffOrAdmin={isStaffOrAdmin}
            composerMode={composerMode}
            setComposerMode={setComposerMode}
            replyText={replyText}
            setReplyText={setReplyText}
            handlePostReply={handlePostReply}
            isPosting={commandMutation.isPending}
          />

          {/* Audit / Event Log */}
          {events.length > 0 ? (
            <div className="bg-white border border-zinc-200 rounded-xl p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-2.5 text-sm tracking-tight">
                Activity History
              </h3>
              <div className="space-y-2 text-xs">
                {events.map((ev) => (
                  <div key={ev.id} className="flex items-center justify-between text-zinc-500">
                    <span>
                      <strong className="text-zinc-950">
                        {ev.actor?.displayName || 'System'}
                      </strong>{' '}
                      &mdash; {ev.type.replace(/_/g, ' ')}
                    </span>
                    <span className="font-mono tabular-nums text-[11px]">
                      {new Date(ev.occurredAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        {/* Right Details Column */}
        <div className="bg-white border border-zinc-200 rounded-xl p-4 space-y-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 pb-2 border-b border-zinc-200 text-sm tracking-tight">
            Ticket Properties
          </h2>

          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between items-center">
              <span className="text-zinc-500">Status</span>
              <TicketStatusBadge status={ticket.status} />
            </div>
            <div className="flex justify-between items-center">
              <span className="text-zinc-500">Priority</span>
              <PriorityBadge priority={ticket.priority} />
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Urgency / Impact</span>
              <span className="font-medium text-zinc-950">
                {ticket.urgency} / {ticket.impact}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Assigned To</span>
              <span className="font-medium text-zinc-950">
                {ticket.assignee?.displayName || 'Unassigned'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Requester</span>
              <span className="font-medium text-zinc-950">
                {ticket.requester?.displayName || '—'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Department</span>
              <span className="font-medium text-zinc-950">
                {ticket.requesterDepartment?.name || '—'}
              </span>
            </div>
            {ticket.location ? (
              <div className="flex justify-between">
                <span className="text-zinc-500">Location</span>
                <span className="font-medium text-zinc-950">
                  {ticket.location.name || ticket.location.code}
                </span>
              </div>
            ) : null}
            <div className="flex justify-between">
              <span className="text-zinc-500">Last Updated</span>
              <span className="text-zinc-950 font-mono tabular-nums">
                {new Date(ticket.updatedAt).toLocaleString()}
              </span>
            </div>
            {activeCycle?.resolution?.dueAt ? (
              <div className="flex justify-between">
                <span className="text-zinc-500">Resolution Due</span>
                <span className="text-amber-700 font-medium font-mono tabular-nums">
                  {new Date(activeCycle.resolution.dueAt).toLocaleString()}
                </span>
              </div>
            ) : null}
          </div>

          {ticket.resolution || isClosed ? (
            <section className="space-y-3 border-t border-zinc-200 pt-3">
              <h3 className="text-xs font-semibold text-zinc-950">Resolution &amp; closure</h3>
              <dl className="space-y-3">
                {ticket.resolution ? (
                  <TicketAttribution
                    label={['RESOLVED', 'CLOSED'].includes(ticket.status) ? 'Resolved by' : 'Last resolved by'}
                    person={resolver}
                    occurredAt={ticket.resolution.resolvedAt}
                  />
                ) : null}
                {isClosed ? (
                  <TicketAttribution label="Confirmed & closed by" person={closer} occurredAt={ticket.closedAt} />
                ) : ticket.status === 'RESOLVED' ? (
                  <div>
                    <dt className="mb-1 text-[11px] text-zinc-500">Confirmation</dt>
                    <dd className="text-xs text-zinc-700">Awaiting requester confirmation</dd>
                  </div>
                ) : null}
              </dl>
              {isClosed && closer?.id && ticket.requester?.id && closer.id !== ticket.requester.id ? (
                <p className="text-[11px] text-zinc-500">Closure recorded on behalf of the requester.</p>
              ) : null}
            </section>
          ) : null}

          {ticket.assetSnapshots?.length > 0 ? (
            <div className="pt-3 border-t border-zinc-200 space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Linked IT Assets ({ticket.assetSnapshots.length})
              </div>
              {ticket.assetSnapshots.map((asset) => (
                <div
                  key={asset.assetId || asset.assetTag}
                  className="p-2.5 rounded-lg bg-zinc-50 border border-zinc-200"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-zinc-900 font-mono tabular-nums">
                      {asset.assetTag}
                    </span>
                    {asset.status ? <AssetStatusBadge status={asset.status} /> : null}
                  </div>
                  <div className="text-xs font-medium text-zinc-950 mt-1 font-mono">
                    {asset.model || asset.category}
                  </div>
                  {isStaffOrAdmin && asset.assetId ? (
                    <div className="mt-2 flex items-center gap-2.5 flex-wrap">
                      <Link
                        to={`${basePath}/assets/${asset.assetId}`}
                        className="text-[11px] font-medium text-zinc-900 no-underline hover:underline inline-flex items-center gap-1"
                      >
                        Inspect Asset Record <ArrowUpRight className="w-3 h-3" />
                      </Link>
                      {!['CLOSED', 'CANCELLED'].includes(ticket.status) ? (
                        <button
                          type="button"
                          disabled={remoteSessionMutation.isPending}
                          onClick={() => remoteSessionMutation.mutate(asset.assetId)}
                          className="text-[11px] font-medium text-zinc-900 hover:bg-zinc-100 bg-white border border-zinc-200 px-2 py-0.5 rounded-md inline-flex items-center gap-1 disabled:opacity-60"
                        >
                          <Monitor className="w-3 h-3" />
                          {remoteSessionMutation.isPending && pendingRemoteAssetId === asset.assetId
                            ? 'Connecting…'
                            : 'Remote Support'}
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>
      {remoteSession?.ticketId === ticketId && isStaffOrAdmin ? (
        <div
          className={remoteWindowMode === 'minimized'
            ? 'fixed bottom-4 right-4 z-50 w-auto max-w-[calc(100vw-2rem)]'
            : remoteWindowMode === 'maximized'
              ? 'fixed inset-0 z-50 flex items-center justify-center bg-zinc-950 p-0'
              : 'fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-3 sm:p-4'}
          role="dialog"
          aria-modal={remoteWindowMode !== 'minimized'}
          aria-label={`Remote support for ${remoteSession.assetTag}`}
        >
          <div className={`flex flex-col bg-white overflow-hidden ${remoteWindowMode === 'minimized'
            ? 'w-80 max-w-full rounded-xl border border-zinc-200 shadow-xl'
            : remoteWindowMode === 'maximized'
              ? 'w-full h-full max-w-none rounded-none border-0 shadow-none'
              : 'w-full max-w-7xl h-[88vh] rounded-xl border border-zinc-200 shadow-2xl'}`}>
            <div className={`flex shrink-0 items-center justify-between gap-3 bg-zinc-50 ${remoteWindowMode === 'minimized'
              ? 'px-3 py-2'
              : 'px-4 py-2.5 border-b border-zinc-200'}`}>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  {remoteWindowMode === 'minimized'
                    ? <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />
                    : <Monitor className="w-4 h-4 text-zinc-900 shrink-0" />}
                  <span className="text-xs font-semibold text-zinc-950 truncate" title={remoteSession.assetTag}>
                    {remoteWindowMode === 'minimized' ? 'Remote' : 'Remote Support'} &mdash;{' '}
                    <span className="font-mono">{remoteSession.assetTag}</span>
                  </span>
                  <span className={`text-[11px] text-zinc-500 truncate ${remoteWindowMode === 'minimized' ? 'hidden' : 'hidden sm:inline'}`}>
                    ({remoteSession.model})
                  </span>
                </div>
                <p className={`text-[11px] text-zinc-500 mt-0.5 ${remoteWindowMode === 'minimized' ? 'hidden' : ''}`}>
                  The end user must approve the desktop consent prompt before screen control starts.
                </p>
              </div>
              <div className={`flex items-center shrink-0 ${remoteWindowMode === 'minimized' ? 'gap-1' : 'gap-2'}`}>
                <a
                  href={remoteSession.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className={`px-2.5 py-1 text-[11px] font-medium bg-white border border-zinc-200 hover:bg-zinc-100 text-zinc-950 rounded-lg items-center gap-1 no-underline ${remoteWindowMode === 'minimized' ? 'hidden' : 'inline-flex'}`}
                >
                  Open in tab <ExternalLink className="w-3 h-3" />
                </a>
                <button
                  type="button"
                  aria-label={remoteWindowMode === 'minimized' ? 'Restore remote support' : 'Minimize remote support'}
                  title={remoteWindowMode === 'minimized' ? 'Restore remote support' : 'Minimize remote support'}
                  onClick={() => {
                    if (remoteWindowMode === 'minimized') {
                      setRemoteWindowMode(lastExpandedMode)
                    } else {
                      setLastExpandedMode(remoteWindowMode)
                      setRemoteWindowMode('minimized')
                    }
                  }}
                  className="p-1.5 bg-white border border-zinc-200 hover:bg-zinc-100 text-zinc-950 rounded-lg inline-flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-500"
                >
                  {remoteWindowMode === 'minimized'
                    ? <Minimize2 className="w-3 h-3" />
                    : <Minus className="w-3 h-3" />}
                </button>
                {remoteWindowMode !== 'minimized' || lastExpandedMode !== 'maximized' ? (
                  <button
                    type="button"
                    aria-label={remoteWindowMode === 'maximized' ? 'Restore remote support' : 'Maximize remote support'}
                    title={remoteWindowMode === 'maximized' ? 'Restore remote support' : 'Maximize remote support'}
                    onClick={() => setRemoteWindowMode(remoteWindowMode === 'maximized' ? 'normal' : 'maximized')}
                    className="p-1.5 bg-white border border-zinc-200 hover:bg-zinc-100 text-zinc-950 rounded-lg inline-flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-500"
                  >
                    {remoteWindowMode === 'maximized'
                      ? <Minimize2 className="w-3 h-3" />
                      : <Maximize2 className="w-3 h-3" />}
                  </button>
                ) : null}
                <button
                  type="button"
                  aria-label="Close Session"
                  title="Close Session"
                  onClick={closeRemoteSession}
                  className="px-2.5 py-1 text-[11px] font-medium bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg inline-flex items-center gap-1"
                >
                  <X className="w-3 h-3" />
                  {remoteWindowMode !== 'minimized' ? 'Close Session' : null}
                </button>
              </div>
            </div>
            {/* Keep this wrapper and iframe in place so window controls preserve the live session. */}
            <div
              className={remoteWindowMode === 'minimized'
                ? 'h-0 w-0 overflow-hidden opacity-0 pointer-events-none'
                : 'flex-1 min-h-0 bg-zinc-950'}
              aria-hidden={remoteWindowMode === 'minimized'}
              inert={remoteWindowMode === 'minimized'}
            >
              <iframe
                src={remoteSession.url}
                title={`Remote support session for ${remoteSession.assetTag}`}
                className="w-full h-full border-0 bg-zinc-950"
                allow="clipboard-read; clipboard-write; fullscreen"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
