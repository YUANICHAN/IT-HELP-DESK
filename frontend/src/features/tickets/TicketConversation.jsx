import { Fragment, useEffect, useRef } from 'react'
import { Lock, MessageSquare, Send } from 'lucide-react'
import UserAvatar from '../../shared/components/UserAvatar.jsx'

function validDate(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

export default function TicketConversation({
  ticket, user, commentsQuery, isStaffOrAdmin, composerMode, setComposerMode,
  replyText, setReplyText, handlePostReply, isPosting,
}) {
  const comments = commentsQuery.data?.comments ?? []
  const messageCount = commentsQuery.data?.pagination?.total ?? comments.length
  const viewportRef = useRef(null)
  const followLatestRef = useRef(true)
  const lastMessageId = comments.at(-1)?.id
  const isInternalMode = isStaffOrAdmin && composerMode === 'INTERNAL'

  useEffect(() => {
    const viewport = viewportRef.current
    if (viewport && followLatestRef.current) viewport.scrollTop = viewport.scrollHeight
  }, [lastMessageId, comments.length])

  function submitReply(event) {
    followLatestRef.current = true
    handlePostReply(event)
  }

  function handleComposerKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      if (!isPosting) event.currentTarget.form?.requestSubmit()
    }
  }

  return (
    <section aria-labelledby="ticket-conversation-title" className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
      <div className="flex items-center justify-between gap-3 border-b border-zinc-200 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-zinc-500" aria-hidden="true" />
          <h2 id="ticket-conversation-title" className="text-sm font-semibold tracking-tight text-zinc-950">Conversation</h2>
          <span className="font-mono text-[11px] text-zinc-500">{messageCount}</span>
        </div>
        <span className="hidden text-[11px] text-zinc-500 sm:inline">Ticket messages</span>
      </div>

      <div
        ref={viewportRef}
        role="log"
        aria-label="Ticket conversation"
        aria-live="polite"
        aria-relevant="additions"
        onScroll={(event) => {
          const viewport = event.currentTarget
          followLatestRef.current = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight < 80
        }}
        className="max-h-[560px] min-h-60 space-y-5 overflow-y-auto overscroll-contain bg-zinc-50/70 p-4 sm:p-5"
      >
        {commentsQuery.isLoading ? (
          <p role="status" className="py-10 text-center text-xs text-zinc-500">Loading conversation…</p>
        ) : commentsQuery.error ? (
          <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
            Unable to load the conversation.{' '}
            <button type="button" onClick={() => commentsQuery.refetch()} className="font-medium underline underline-offset-2">Retry</button>
          </div>
        ) : comments.length === 0 ? (
          <div className="flex min-h-44 flex-col items-center justify-center gap-2 text-center">
            <MessageSquare className="h-5 w-5 text-zinc-400" aria-hidden="true" />
            <p className="text-xs font-medium text-zinc-700">No messages yet</p>
            <p className="text-xs text-zinc-500">Send a reply to start the conversation.</p>
          </div>
        ) : comments.map((message, index) => {
          const isOwn = Boolean(message.author?.id && message.author.id === user?.id)
          const knownPerson = [user, ticket.requester, ticket.assignee]
            .find((person) => person?.id && person.id === message.author?.id)
          const name = message.author?.displayName || knownPerson?.displayName || 'Former user'
          const avatarUrl = message.author?.avatarUrl || message.author?.profilePictureUrl ||
            knownPerson?.avatarUrl || knownPerson?.profilePictureUrl
          const isInternal = message.visibility === 'INTERNAL'
          const date = validDate(message.createdAt)
          const previousDate = index > 0 ? validDate(comments[index - 1].createdAt) : null
          const showDate = index === 0 || date?.toDateString() !== previousDate?.toDateString()
          const nameId = `message-${message.id}-author`
          return (
            <Fragment key={message.id}>
              {showDate ? (
                <div className="flex items-center gap-3 py-1 text-[10px] text-zinc-400">
                  <span className="h-px flex-1 bg-zinc-200" />
                  <span>{date?.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) || 'Unknown date'}</span>
                  <span className="h-px flex-1 bg-zinc-200" />
                </div>
              ) : null}
              <article aria-labelledby={nameId} className={`flex items-end gap-2.5 ${isOwn ? 'flex-row-reverse' : ''}`}>
                <UserAvatar name={name} avatarUrl={avatarUrl} />
                <div className={`flex min-w-0 max-w-[85%] flex-col gap-1 sm:max-w-[78%] ${isOwn ? 'items-end' : 'items-start'}`}>
                  <div className="flex flex-wrap items-center gap-1.5 px-1 text-[11px]">
                    <span id={nameId} className="font-medium text-zinc-700">{name}</span>
                    {isOwn ? <span className="text-zinc-400">You</span> : null}
                    {message.author?.id && message.author.id === ticket.requester?.id ? (
                      <span className="text-zinc-400">Requester</span>
                    ) : message.author?.id && message.author.id === ticket.assignee?.id ? (
                      <span className="text-zinc-400">Support</span>
                    ) : null}
                  </div>
                  <div className={`min-w-0 max-w-full rounded-2xl border px-3 py-2.5 ${
                    isInternal ? 'border-amber-200 bg-amber-50 text-zinc-950' :
                      isOwn ? 'rounded-br-md border-zinc-900 bg-zinc-900 text-white' :
                        'rounded-bl-md border-zinc-200 bg-white text-zinc-950'
                  }`}>
                    {isInternal ? (
                      <span className="mb-1.5 flex items-center gap-1 text-[10px] font-medium text-amber-700">
                        <Lock className="h-3 w-3" aria-hidden="true" />Internal note · Staff only
                      </span>
                    ) : null}
                    <p className="whitespace-pre-wrap break-words text-xs leading-relaxed [overflow-wrap:anywhere]">{message.body}</p>
                  </div>
                  <time
                    dateTime={date?.toISOString()}
                    title={date?.toLocaleString()}
                    className="px-1 font-mono text-[10px] tabular-nums text-zinc-400"
                  >
                    {date?.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) || 'Unknown time'}
                  </time>
                </div>
              </article>
            </Fragment>
          )
        })}
      </div>

      <form onSubmit={submitReply} className="space-y-3 border-t border-zinc-200 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 p-1">
            <button
              type="button"
              aria-pressed={!isInternalMode}
              onClick={() => setComposerMode('PUBLIC')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${!isInternalMode ? 'bg-white text-zinc-950' : 'text-zinc-500 hover:text-zinc-950'}`}
            >
              Reply
            </button>
            {isStaffOrAdmin ? (
              <button
                type="button"
                aria-pressed={isInternalMode}
                onClick={() => setComposerMode('INTERNAL')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${isInternalMode ? 'bg-zinc-900 text-white' : 'text-zinc-500 hover:text-zinc-950'}`}
              >
                <Lock className="h-3 w-3" aria-hidden="true" />Internal Note
              </button>
            ) : null}
          </div>
          <span className="text-[11px] text-zinc-500">{isInternalMode ? 'Visible to authorized support staff' : 'Visible to requester'}</span>
        </div>

        <div className="flex items-start gap-2.5">
          <UserAvatar name={user?.displayName || 'You'} avatarUrl={user?.avatarUrl} profilePictureUrl={user?.profilePictureUrl} />
          <div className="min-w-0 flex-1">
            <div className="mb-1.5 text-[11px] font-medium text-zinc-700">{user?.displayName || 'You'}</div>
            <div className={`overflow-hidden rounded-xl border focus-within:border-zinc-900 ${isInternalMode ? 'border-amber-200 bg-amber-50/50' : 'border-zinc-200 bg-white'}`}>
              <label htmlFor="ticket-reply" className="sr-only">{isInternalMode ? 'Internal note' : 'Message'}</label>
              <textarea
                id="ticket-reply"
                rows={3}
                value={replyText}
                disabled={isPosting}
                onChange={(event) => setReplyText(event.target.value)}
                onKeyDown={handleComposerKeyDown}
                placeholder={isInternalMode ? 'Write an internal note…' : 'Write a reply…'}
                className="block max-h-48 min-h-20 w-full resize-y border-0 bg-transparent px-3 py-2.5 text-xs leading-relaxed text-zinc-950 placeholder:text-zinc-400 focus:outline-none disabled:opacity-60"
              />
              <div className="flex items-center justify-between gap-2 px-3 pb-2.5">
                <span className="hidden text-[10px] text-zinc-400 sm:inline">Enter to send · Shift+Enter for a new line</span>
                <button
                  type="submit"
                  disabled={isPosting || !replyText.trim()}
                  className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  {isPosting ? 'Sending…' : isInternalMode ? 'Add note' : 'Send reply'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </form>
    </section>
  )
}
