import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Lock,
  Paperclip,
  Send,
} from 'lucide-react'
import { useAuth } from '../features/auth/useAuth.js'
import { ROLES, getRoleBasePath, normalizeRole } from '../shared/config/navigation.js'
import {
  AssetStatusBadge,
  PriorityBadge,
  TicketStatusBadge,
} from '../shared/components/ItsmBadges.jsx'
import { MOCK_ASSETS, MOCK_EMPLOYEES, MOCK_TICKETS } from '../shared/data/mockItsmData.js'

export default function TicketDetailsPage() {
  const { ticketId } = useParams()
  const { user } = useAuth()
  const normalizedRole = normalizeRole(user?.role)
  const basePath = getRoleBasePath(normalizedRole)
  const isStaffOrAdmin =
    normalizedRole === ROLES.ADMIN || normalizedRole === ROLES.TECHNICIAN

  const initialTicket =
    MOCK_TICKETS.find((t) => t.id === ticketId) || MOCK_TICKETS[0]

  const [ticket, setTicket] = useState(initialTicket)
  const [composerMode, setComposerMode] = useState('public')
  const [replyText, setReplyText] = useState('')

  const itAgents = MOCK_EMPLOYEES.filter(
    (e) => e.role === 'Administrator' || e.role === 'IT Staff'
  )
  const linkedAsset = ticket.assetTag
    ? MOCK_ASSETS.find((a) => a.tag === ticket.assetTag)
    : null

  const visibleMessages = ticket.messages.filter(
    (m) => isStaffOrAdmin || m.type === 'public'
  )

  function handleFieldChange(field, value) {
    setTicket((prev) => ({
      ...prev,
      [field]: value,
      updatedAt: '2026-12-10 11:34',
    }))
  }

  function handlePostReply(e) {
    e.preventDefault()
    if (!replyText.trim()) return

    const newMsg = {
      id: `MSG-${Date.now()}`,
      author: user?.name || 'Marcus Chen',
      title: normalizedRole,
      type: composerMode,
      timestamp: '2026-12-10 11:34',
      text: replyText.trim(),
    }

    setTicket((prev) => ({
      ...prev,
      updatedAt: '2026-12-10 11:34',
      messages: [...prev.messages, newMsg],
    }))
    setReplyText('')
  }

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
                {ticket.id}
              </span>
              <TicketStatusBadge status={ticket.status} />
              <PriorityBadge priority={ticket.priority} />
            </div>
            <h1 className="text-base sm:text-lg font-semibold text-[#172033] mt-1">
              {ticket.subject}
            </h1>
          </div>
        </div>

        {isStaffOrAdmin && ticket.status !== 'Resolved' ? (
          <button
            type="button"
            onClick={() => handleFieldChange('status', 'Resolved')}
            className="px-3.5 py-1.5 text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white rounded-[6px] inline-flex items-center gap-1.5 self-start sm:self-auto"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Resolve Ticket
          </button>
        ) : null}
      </div>

      {/* Two-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        {/* Main Column */}
        <div className="lg:col-span-2 space-y-4">
          {/* Request Description Card */}
          <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4 sm:p-5">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#E7EAF0]">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-[6px] bg-slate-800 text-white text-xs font-semibold flex items-center justify-center">
                  {ticket.requesterName.split(' ').map((n) => n[0]).join('')}
                </div>
                <div>
                  <div className="text-xs font-semibold text-[#172033]">
                    {ticket.requesterName}
                  </div>
                  <div className="text-[11px] text-[#667085]">
                    {ticket.department} &bull; Submitted {ticket.createdAt}
                  </div>
                </div>
              </div>
              <span className="text-[11px] text-[#98A2B3]">Original Request</span>
            </div>

            <p className="text-sm text-[#172033] leading-relaxed whitespace-pre-line">
              {ticket.description}
            </p>

            {ticket.attachments?.length ? (
              <div className="mt-4 pt-3 border-t border-[#E7EAF0]">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#667085] mb-2">
                  Attachments ({ticket.attachments.length})
                </div>
                <div className="flex flex-wrap gap-2">
                  {ticket.attachments.map((file) => (
                    <span
                      key={file}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] bg-[#F6F8FB] border border-[#E7EAF0] text-xs text-[#172033]"
                    >
                      <Paperclip className="w-3.5 h-3.5 text-[#667085]" />
                      {file}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          {/* Conversation & Activity Timeline */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#667085]">
                Conversation &amp; Activity ({visibleMessages.length})
              </h2>
              {!isStaffOrAdmin ? (
                <span className="text-[11px] text-[#98A2B3]">
                  Internal IT engineering notes hidden
                </span>
              ) : null}
            </div>

            {visibleMessages.map((msg) => {
              const isInternal = msg.type === 'internal'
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
                        {msg.author}
                      </span>
                      <span className="text-[11px] text-[#667085]">{msg.title}</span>
                      {isInternal ? (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-semibold uppercase tracking-wide bg-amber-100 text-amber-800 border border-amber-300">
                          <Lock className="w-2.5 h-2.5" />
                          Internal Note (IT Staff Only)
                        </span>
                      ) : null}
                    </div>
                    <span className="text-[11px] text-[#98A2B3] tabular-nums">
                      {msg.timestamp}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-[#172033] leading-relaxed whitespace-pre-line">
                    {msg.text}
                  </p>
                </div>
              )
            })}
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
                  onClick={() => setComposerMode('public')}
                  className={`px-2.5 py-1 rounded-[4px] text-xs font-medium transition-colors ${
                    composerMode === 'public'
                      ? 'bg-white text-[#172033] shadow-xs'
                      : 'text-[#667085] hover:text-[#172033]'
                  }`}
                >
                  Public Reply
                </button>
                {isStaffOrAdmin ? (
                  <button
                    type="button"
                    onClick={() => setComposerMode('internal')}
                    className={`px-2.5 py-1 rounded-[4px] text-xs font-medium inline-flex items-center gap-1 transition-colors ${
                      composerMode === 'internal'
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
                {composerMode === 'internal'
                  ? 'Restricted: Only visible to IT Staff and Administrators'
                  : 'Visible to requester via email & portal'}
              </span>
            </div>

            <textarea
              rows={3}
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Write a response or resolution update..."
              className={`w-full p-2.5 text-xs sm:text-sm border border-[#E7EAF0] rounded-[6px] focus:border-[#2563EB] focus:outline-none ${
                composerMode === 'internal' ? 'bg-amber-50/40' : 'bg-white'
              }`}
            />

            <div className="mt-2.5 flex items-center justify-between">
              <span className="text-[11px] text-[#98A2B3]">
                Logged in as {user?.name || 'Administrator'}
              </span>
              <button
                type="submit"
                className="px-3.5 py-1.5 text-xs font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-[6px] inline-flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                Post Update
              </button>
            </div>
          </form>
        </div>

        {/* Right Details Column */}
        <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4 space-y-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#667085] pb-2 border-b border-[#E7EAF0]">
            Ticket Properties
          </h2>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block text-[#667085] font-medium mb-1">Status</label>
              {isStaffOrAdmin ? (
                <select
                  value={ticket.status}
                  onChange={(e) => handleFieldChange('status', e.target.value)}
                  className="w-full h-8 px-2.5 bg-[#F6F8FB] border border-[#E7EAF0] rounded-[6px] font-medium text-[#172033]"
                >
                  {['Open', 'In Progress', 'Pending', 'Resolved', 'Closed'].map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              ) : (
                <TicketStatusBadge status={ticket.status} />
              )}
            </div>

            <div>
              <label className="block text-[#667085] font-medium mb-1">Priority</label>
              {isStaffOrAdmin ? (
                <select
                  value={ticket.priority}
                  onChange={(e) => handleFieldChange('priority', e.target.value)}
                  className="w-full h-8 px-2.5 bg-[#F6F8FB] border border-[#E7EAF0] rounded-[6px] font-medium text-[#172033]"
                >
                  {['Low', 'Medium', 'High', 'Critical'].map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              ) : (
                <PriorityBadge priority={ticket.priority} />
              )}
            </div>

            <div>
              <label className="block text-[#667085] font-medium mb-1">
                Assigned IT Staff
              </label>
              {isStaffOrAdmin ? (
                <select
                  value={ticket.assignedTo || ''}
                  onChange={(e) => handleFieldChange('assignedTo', e.target.value)}
                  className="w-full h-8 px-2.5 bg-[#F6F8FB] border border-[#E7EAF0] rounded-[6px] font-medium text-[#172033]"
                >
                  <option value="">Unassigned</option>
                  {itAgents.map((agent) => (
                    <option key={agent.id} value={agent.name}>{agent.name}</option>
                  ))}
                </select>
              ) : (
                <div className="font-medium text-[#172033]">
                  {ticket.assignedTo || 'Unassigned'}
                </div>
              )}
            </div>

            <div>
              <label className="block text-[#667085] font-medium mb-1">Category</label>
              {isStaffOrAdmin ? (
                <select
                  value={ticket.category}
                  onChange={(e) => handleFieldChange('category', e.target.value)}
                  className="w-full h-8 px-2.5 bg-[#F6F8FB] border border-[#E7EAF0] rounded-[6px] font-medium text-[#172033]"
                >
                  {['Hardware', 'Software', 'Network & VPN', 'Access & Permissions', 'Security'].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              ) : (
                <div className="font-medium text-[#172033]">{ticket.category}</div>
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-[#E7EAF0] space-y-2.5 text-xs">
            <div className="flex justify-between">
              <span className="text-[#667085]">Requester</span>
              <span className="font-medium text-[#172033]">{ticket.requesterName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#667085]">Department</span>
              <span className="font-medium text-[#172033]">{ticket.department}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#667085]">Created</span>
              <span className="text-[#172033] tabular-nums">{ticket.createdAt}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#667085]">Last Updated</span>
              <span className="text-[#172033] tabular-nums">{ticket.updatedAt}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#667085]">SLA Target</span>
              <span className="text-amber-700 font-medium tabular-nums">
                {ticket.slaDue}
              </span>
            </div>
          </div>

          {linkedAsset ? (
            <div className="pt-3 border-t border-[#E7EAF0]">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#667085] mb-2">
                Linked IT Asset
              </div>
              <div className="p-2.5 rounded-[6px] bg-[#F6F8FB] border border-[#E7EAF0]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#2563EB] tabular-nums">
                    {linkedAsset.tag}
                  </span>
                  <AssetStatusBadge status={linkedAsset.status} />
                </div>
                <div className="text-xs font-medium text-[#172033] mt-1">
                  {linkedAsset.name}
                </div>
                {isStaffOrAdmin ? (
                  <Link
                    to={`${basePath}/assets/${linkedAsset.tag}`}
                    className="mt-2 text-[11px] font-medium text-[#2563EB] no-underline hover:underline inline-flex items-center gap-1"
                  >
                    Inspect Asset Record <ArrowUpRight className="w-3 h-3" />
                  </Link>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}