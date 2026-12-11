import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Lock,
  Play,
  Send,
  UserCheck,
} from 'lucide-react'
import { useAuth } from '../features/auth/useAuth.js'
import {
  fetchTicketComments,
  fetchTicketDetail,
  fetchTicketEvents,
  runTicketCommand,
} from '../shared/api/ticketsApi.js'
import { ticketKeys } from '../shared/api/queryKeys.js'
import { useToast } from '../shared/feedback/useToast.js'
import { ROLES, getRoleBasePath, normalizeRole } from '../shared/config/navigation.js'
import {
  AssetStatusBadge,
  PriorityBadge,
  TicketStatusBadge,
} from '../shared/components/ItsmBadges.jsx'

export default function TicketDetailsPage() {
  const { ticketId } = useParams()
  const { user } = useAuth()
  const { showToast } = useToast()
  const queryClient = useQueryClient()

  const normalizedRole = normalizeRole(user?.role)
  const basePath = getRoleBasePath(normalizedRole)
  const isStaffOrAdmin =
    normalizedRole === ROLES.ADMIN || normalizedRole === ROLES.TECHNICIAN

  const [composerMode, setComposerMode] = useState('PUBLIC')
  const [replyText, setReplyText] = useState('')
  const [resolveOpen, setResolveOpen] = useState(false)
  const [resolutionSummary, setResolutionSummary] = useState('')
  const [resolutionCode, setResolutionCode] = useState('FIXED')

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
  const comments = commentsQuery.data?.comments ?? []
  const events = eventsQuery.data?.events ?? []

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
    return <div className="p-6 text-xs text-[#667085]">Loading ticket details…</div>
  }

  if (ticketQuery.error || !ticket) {
    return (
      <div className="p-4 rounded-[6px] bg-red-50 border border-red-200 text-xs text-red-700">
        {ticketQuery.error?.message || 'Ticket was not found.'}
      </div>
    )
  }

  const activeCycle = ticket.slaCycles?.find(
    (c) => c.cycleNumber === ticket.slaCycleNumber,
  )

  return (
    <div>
      {/* Header */}
      <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Link
            to={`${basePath}/tickets`}
            title="Back to tickets"
            className="p-1.5 bg-white border border-[#E7EAF0] rounded-[6px] text-[#667085] hover:text-[#172033] hover:bg-slate-50 no-underline"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-[#2563EB] tabular-nums bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-[5px]">
                {ticket.reference}
              </span>
              <TicketStatusBadge status={ticket.status} />
              <PriorityBadge priority={ticket.priority} />
            </div>
            <h1 className="text-base sm:text-lg font-semibold text-[#172033] mt-1">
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
              className="px-3 py-1.5 text-xs font-medium bg-white border border-[#E7EAF0] hover:bg-slate-50 text-[#172033] rounded-[6px] inline-flex items-center gap-1.5"
            >
              <UserCheck className="w-3.5 h-3.5 text-[#2563EB]" />
              Claim Ticket
            </button>
          ) : null}

          {isStaffOrAdmin && (ticket.status === 'ASSIGNED' || ticket.status === 'TRIAGED' || ticket.status === 'NEW') ? (
            <button
              type="button"
              disabled={commandMutation.isPending}
              onClick={() =>
                commandMutation.mutate({
                  action: 'start',
                  body: { expectedVersion: ticket.version },
                })
              }
              className="px-3 py-1.5 text-xs font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-[6px] inline-flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5" />
              Start Work
            </button>
          ) : null}

          {isStaffOrAdmin &&
          ticket.status !== 'RESOLVED' &&
          ticket.status !== 'CLOSED' &&
          ticket.status !== 'CANCELLED' ? (
            <button
              type="button"
              disabled={commandMutation.isPending}
              onClick={() => setResolveOpen((prev) => !prev)}
              className="px-3.5 py-1.5 text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white rounded-[6px] inline-flex items-center gap-1.5"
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
              className="px-3.5 py-1.5 text-xs font-medium bg-[#172033] hover:bg-slate-800 text-white rounded-[6px] inline-flex items-center gap-1.5"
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
          className="mb-5 bg-emerald-50/60 border border-emerald-200 rounded-[7px] p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-emerald-900">
              Complete Ticket Resolution
            </h2>
            <button
              type="button"
              onClick={() => setResolveOpen(false)}
              className="text-xs text-[#667085] hover:text-[#172033]"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#172033] mb-1">
                Resolution Code
              </label>
              <select
                value={resolutionCode}
                onChange={(e) => setResolutionCode(e.target.value)}
                className="w-full h-8 px-2.5 text-xs bg-white border border-[#E7EAF0] rounded-[6px]"
              >
                <option value="FIXED">Fixed</option>
                <option value="WORKAROUND">Workaround Provided</option>
                <option value="FULFILLED">Service Request Fulfilled</option>
                <option value="NO_FAULT_FOUND">No Fault Found</option>
                <option value="DUPLICATE">Duplicate</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#172033] mb-1">
                Resolution Summary *
              </label>
              <input
                type="text"
                required
                value={resolutionSummary}
                onChange={(e) => setResolutionSummary(e.target.value)}
                placeholder="Describe the root cause and fix applied..."
                className="w-full h-8 px-2.5 text-xs bg-white border border-[#E7EAF0] rounded-[6px]"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={commandMutation.isPending}
              className="px-3.5 py-1.5 text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white rounded-[6px]"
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
          <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4 sm:p-5">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#E7EAF0]">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-[6px] bg-slate-800 text-white text-xs font-semibold flex items-center justify-center">
                  {(ticket.requester?.displayName || 'U')
                    .split(' ')
                    .map((n) => n[0])
                    .join('')
                    .slice(0, 2)}
                </div>
                <div>
                  <div className="text-xs font-semibold text-[#172033]">
                    {ticket.requester?.displayName || 'Requester'}
                  </div>
                  <div className="text-[11px] text-[#667085]">
                    {ticket.requesterDepartment?.name || 'Department'} &bull; Submitted{' '}
                    {new Date(ticket.submittedAt).toLocaleString()}
                  </div>
                </div>
              </div>
              <span className="text-[11px] text-[#98A2B3]">
                {ticket.service?.name || ticket.type}
              </span>
            </div>

            <p className="text-sm text-[#172033] leading-relaxed whitespace-pre-line">
              {ticket.description}
            </p>

            {ticket.resolution ? (
              <div className="mt-4 p-3 rounded-[6px] bg-emerald-50/70 border border-emerald-200 text-xs">
                <div className="font-semibold text-emerald-900">
                  Resolution ({ticket.resolution.code})
                </div>
                <p className="text-emerald-800 mt-1">{ticket.resolution.summary}</p>
              </div>
            ) : null}
          </div>

          {/* Comments Timeline */}
          <div className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#667085]">
              Conversation ({comments.length})
            </h2>

            {comments.length === 0 ? (
              <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4 text-xs text-[#667085]">
                No comments posted yet.
              </div>
            ) : (
              comments.map((msg) => {
                const isInternal = msg.visibility === 'INTERNAL'
                return (
                  <div
                    key={msg.id}
                    className={`border rounded-[7px] p-4 ${
                      isInternal
                        ? 'bg-amber-50/60 border-amber-200'
                        : 'bg-white border-[#E7EAF0]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-semibold text-[#172033]">
                          {msg.author?.displayName || 'User'}
                        </span>
                        {isInternal ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-semibold uppercase tracking-wide bg-amber-100 text-amber-800 border border-amber-300">
                            <Lock className="w-2.5 h-2.5" />
                            Internal Note
                          </span>
                        ) : null}
                      </div>
                      <span className="text-[11px] text-[#98A2B3] tabular-nums">
                        {new Date(msg.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-[#172033] leading-relaxed whitespace-pre-line">
                      {msg.body}
                    </p>
                  </div>
                )
              })
            )}
          </div>

          {/* Reply / Internal Note Composer */}
          <form
            onSubmit={handlePostReply}
            className="bg-white border border-[#E7EAF0] rounded-[7px] p-4"
          >
            <div className="flex items-center justify-between gap-2 mb-2.5 flex-wrap">
              <div className="flex items-center gap-1 bg-[#F6F8FB] p-1 rounded-[6px] border border-[#E7EAF0]">
                <button
                  type="button"
                  onClick={() => setComposerMode('PUBLIC')}
                  className={`px-2.5 py-1 rounded-[4px] text-xs font-medium transition-colors ${
                    composerMode === 'PUBLIC'
                      ? 'bg-white text-[#172033] shadow-xs'
                      : 'text-[#667085] hover:text-[#172033]'
                  }`}
                >
                  Public Reply
                </button>
                {isStaffOrAdmin ? (
                  <button
                    type="button"
                    onClick={() => setComposerMode('INTERNAL')}
                    className={`px-2.5 py-1 rounded-[4px] text-xs font-medium inline-flex items-center gap-1 transition-colors ${
                      composerMode === 'INTERNAL'
                        ? 'bg-amber-100 text-amber-900 border border-amber-300'
                        : 'text-[#667085] hover:text-[#172033]'
                    }`}
                  >
                    <Lock className="w-3 h-3" />
                    Internal Note
                  </button>
                ) : null}
              </div>

              <span className="text-[11px] text-[#667085]">
                {composerMode === 'INTERNAL'
                  ? 'Restricted: Only visible to Technicians and Administrators'
                  : 'Visible to requester'}
              </span>
            </div>

            <textarea
              rows={3}
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Write a response or update..."
              className={`w-full p-2.5 text-xs sm:text-sm border border-[#E7EAF0] rounded-[6px] focus:border-[#2563EB] focus:outline-none ${
                composerMode === 'INTERNAL' ? 'bg-amber-50/40' : 'bg-white'
              }`}
            />

            <div className="mt-2.5 flex items-center justify-between">
              <span className="text-[11px] text-[#98A2B3]">
                Version {ticket.version}
              </span>
              <button
                type="submit"
                disabled={commandMutation.isPending || !replyText.trim()}
                className="px-3.5 py-1.5 text-xs font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-[6px] inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" />
                {commandMutation.isPending ? 'Posting…' : 'Post Update'}
              </button>
            </div>
          </form>

          {/* Audit / Event Log */}
          {events.length > 0 ? (
            <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#667085] mb-2.5">
                Activity History
              </h3>
              <div className="space-y-2 text-xs">
                {events.map((ev) => (
                  <div key={ev.id} className="flex items-center justify-between text-[#667085]">
                    <span>
                      <strong className="text-[#172033]">
                        {ev.actor?.displayName || 'System'}
                      </strong>{' '}
                      &mdash; {ev.type.replace(/_/g, ' ')}
                    </span>
                    <span className="tabular-nums text-[11px]">
                      {new Date(ev.occurredAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        {/* Right Details Column */}
        <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4 space-y-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#667085] pb-2 border-b border-[#E7EAF0]">
            Ticket Properties
          </h2>

          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between items-center">
              <span className="text-[#667085]">Status</span>
              <TicketStatusBadge status={ticket.status} />
            </div>
            <div className="flex justify-between items-center">
              <span className="text-[#667085]">Priority</span>
              <PriorityBadge priority={ticket.priority} />
            </div>
            <div className="flex justify-between">
              <span className="text-[#667085]">Urgency / Impact</span>
              <span className="font-medium text-[#172033]">
                {ticket.urgency} / {ticket.impact}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#667085]">Assigned To</span>
              <span className="font-medium text-[#172033]">
                {ticket.assignee?.displayName || 'Unassigned'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#667085]">Requester</span>
              <span className="font-medium text-[#172033]">
                {ticket.requester?.displayName || '—'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#667085]">Department</span>
              <span className="font-medium text-[#172033]">
                {ticket.requesterDepartment?.name || '—'}
              </span>
            </div>
            {ticket.location ? (
              <div className="flex justify-between">
                <span className="text-[#667085]">Location</span>
                <span className="font-medium text-[#172033]">
                  {ticket.location.name || ticket.location.code}
                </span>
              </div>
            ) : null}
            <div className="flex justify-between">
              <span className="text-[#667085]">Last Updated</span>
              <span className="text-[#172033] tabular-nums">
                {new Date(ticket.updatedAt).toLocaleString()}
              </span>
            </div>
            {activeCycle?.resolution?.dueAt ? (
              <div className="flex justify-between">
                <span className="text-[#667085]">Resolution Due</span>
                <span className="text-amber-700 font-medium tabular-nums">
                  {new Date(activeCycle.resolution.dueAt).toLocaleString()}
                </span>
              </div>
            ) : null}
          </div>

          {ticket.assetSnapshots?.length > 0 ? (
            <div className="pt-3 border-t border-[#E7EAF0] space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
                Linked IT Assets ({ticket.assetSnapshots.length})
              </div>
              {ticket.assetSnapshots.map((asset) => (
                <div
                  key={asset.assetId || asset.assetTag}
                  className="p-2.5 rounded-[6px] bg-[#F6F8FB] border border-[#E7EAF0]"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#2563EB] tabular-nums">
                      {asset.assetTag}
                    </span>
                    {asset.status ? <AssetStatusBadge status={asset.status} /> : null}
                  </div>
                  <div className="text-xs font-medium text-[#172033] mt-1">
                    {asset.model || asset.category}
                  </div>
                  {isStaffOrAdmin && asset.assetId ? (
                    <Link
                      to={`${basePath}/assets/${asset.assetId}`}
                      className="mt-2 text-[11px] font-medium text-[#2563EB] no-underline hover:underline inline-flex items-center gap-1"
                    >
                      Inspect Asset Record <ArrowUpRight className="w-3 h-3" />
                    </Link>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}