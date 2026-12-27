# Critical ticket alerts

`GET /api/v1/notifications` includes `criticalTickets`, independently of read
state and notification pagination. This contains active, unassigned tickets with
`urgency: CRITICAL` and no `acknowledgedAt`. Technicians receive the departments
covered by their support, triage, or supervision grants; administrators receive
their organization. Employee accounts do not receive this queue.

Each alert includes `id`, `urgency`, `reference`, `title`, `requesterName`,
`primaryAssetTag`, `acknowledgedAt`, `acknowledgedBy`, `assignedTo`, and `version`.
Notification rows also include the current ticket fields (`ticketTitle` retains
the subject alongside the notification's existing event title).

`PATCH /api/v1/tickets/:id/acknowledge` accepts an empty body and requires the
existing authenticated session, completed password change, CSRF token, and IT
staff scope. It returns `{ data: { ticket } }`. Acknowledgement, version increment,
ticket event, and required audit event commit in one transaction. Repeated calls
preserve the first actor and timestamp; concurrent calls produce one audit entry.
Claiming or assigning a critical ticket also sets acknowledgement atomically.

The application shell shows a persistent rose banner below the Topbar until the
ticket is acknowledged, assigned, resolved, cancelled, or closed. The Claim Ticket
button opens the existing detail route; the actual claim action acknowledges it.
The client polls every 10 seconds, including background tabs. A local acknowledgement
removes its banner optimistically; failed requests restore it. Other clients remove
it on their next successful sync.

Web Audio produces a short chime at 0, 45, 90, 135, 180, and 225 seconds. The sixth
chime uses a sharper two-tone pulse. Mute, autoplay restrictions, and per-user
preferences are respected. A suspended tab plays at most one overdue reminder
when resumed, rather than a burst of missed chimes. Simultaneous due tickets
share a chime. Progress is capped and retained per user in session storage.
Intervals stop at the cap or when no alert remains, and sources/contexts close
on logout or unmount.

Desktop alerts are opt-in through the notification dropdown's Enable Desktop
Alerts button. Permission is requested only from that action. Notifications use
the ticket ID as their tag, `requireInteraction: true`, and `silent: true` so the
OS does not add a second sound outside the app's mute control. Clicking focuses
the window and opens the ticket. Unsupported/denied APIs and constructor failures
leave visual alerts available. Native delivery requires an open browser session
and remains subject to browser and Windows notification settings.
