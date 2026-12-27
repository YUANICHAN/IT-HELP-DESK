import { useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { CRITICAL_CHIME_LIMIT } from './criticalAlertSchedule.js'

export default function CriticalTicketBanner({ tickets, progress, soundEnabled, soundReady, acknowledgingId, onAcknowledge, onClaim, claimLabel = 'Claim Ticket' }) {
  const [selectedId, setSelectedId] = useState(null)
  if (!tickets.length) return null
  const ticket = tickets.find(item => item.id === selectedId) || tickets[0]
  const reminder = progress[ticket.id] || { count: 0, remainingSeconds: null }
  const countdown = reminder.remainingSeconds == null ? 'Preparing reminder' : `Next chime in ${reminder.remainingSeconds}s`

  return (
    <section role="region" aria-label="Unacknowledged critical tickets" className="sticky top-16 z-10 border-b border-rose-800 bg-rose-700 px-4 py-3 text-white lg:px-6">
      <div className="flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-100" aria-hidden="true" />
          <div className="min-w-0">
            <p aria-live="polite" aria-atomic="true" className="text-xs font-semibold text-white"><span className="mr-2 rounded border border-white/30 bg-white/10 px-1.5 py-0.5 text-[10px] tracking-wide">CRITICAL</span>{ticket.reference}</p>
            <p className="mt-1 line-clamp-2 text-xs font-medium text-white">{ticket.title}</p>
            <p className="mt-1 text-[11px] text-rose-50">{ticket.requesterName}{ticket.primaryAssetTag ? ` · ${ticket.primaryAssetTag}` : ''}</p>
            <p className="mt-1 text-[11px] text-rose-100">Chime {reminder.count}/{CRITICAL_CHIME_LIMIT} · {!soundEnabled ? 'Sound muted' : reminder.count >= CRITICAL_CHIME_LIMIT ? 'Reminder limit reached' : !soundReady ? 'Click anywhere to enable sound' : countdown}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {tickets.length > 1 ? <>
            <label className="sr-only" htmlFor="critical-ticket-select">Critical ticket</label>
            <select id="critical-ticket-select" value={ticket.id} onChange={event => setSelectedId(event.target.value)} className="max-w-40 rounded-lg border border-white/30 bg-rose-800 px-2 py-2 text-xs text-white">
              {tickets.map(item => <option key={item.id} value={item.id}>{item.reference}</option>)}
            </select>
            <span className="text-[11px] text-rose-100">{tickets.length} pending</span>
          </> : null}
          <button type="button" disabled={Boolean(acknowledgingId)} onClick={() => onAcknowledge(ticket.id)} className="min-h-9 rounded-lg border border-white bg-white px-3 text-xs font-semibold text-rose-800 hover:bg-rose-50 disabled:opacity-60">{acknowledgingId === ticket.id ? 'Acknowledging…' : 'Acknowledge'}</button>
          <button type="button" onClick={() => onClaim(ticket)} className="min-h-9 rounded-lg border border-white/40 bg-white/10 px-3 text-xs font-medium text-white hover:bg-white/20">{claimLabel}</button>
        </div>
      </div>
    </section>
  )
}
