# DeskCore Enterprise ITSM design system

DeskCore is the monochrome presentation system for the LAWFLAW ITSM frontend. It changes presentation and navigation density while preserving API contracts, authentication, authorization, and workflow handlers.

## Surfaces and color

- Canvas: `#FAFAFA`.
- Cards, dialogs, sidebar, topbar, and tables: white.
- Headers and hover states: zinc-50, with zinc-50/70 for row hover.
- Primary ink: zinc-950; body: zinc-700/600; metadata: zinc-500/400.
- Primary actions, active navigation, and focus borders: zinc-900, hovering to zinc-800.
- Borders: 1px zinc-200; table row dividers: zinc-100.
- Cards and dialogs: 12px corners. Inputs and buttons: 8px corners.
- No decorative gradients, glows, or elevated shadows. Flat surfaces use borders.

The CSS-first tokens in `src/styles/tailwind.css` are authoritative. Shared controls use semantic tokens; individual pages use matching zinc utilities.

## Typography

Inter is the primary typeface. JetBrains Mono is used for record IDs, asset tags, serial numbers, timestamps, IP addresses, KPI values, SLA durations, and role/category tags. Both variable fonts are bundled locally under `public/fonts`, together with their licenses.

| Element | Size and treatment |
| --- | --- |
| Page title | 16px, semibold, tight tracking |
| Section/card title | 14px, semibold, tight tracking |
| Table header | 11px, medium, uppercase, wide tracking |
| Table cell, input, label, button | 12px |
| Metadata/status pill | 10–11px |

## Status language

Status pills use 11px medium text, a 1px border, 6px corners, and text labels. Color supplements the label.

| State | Surface / ink / border |
| --- | --- |
| Critical, rejected, lost, damaged | rose-50 / rose-700 / rose-200 |
| High, pending, in repair, internal note | amber-50 / amber-700 / amber-200 |
| Open | sky-50 / sky-700 / sky-200 |
| Resolved, approved, active, in stock | emerald-50 / emerald-700 / emerald-200 |
| Assigned, medium, neutral | zinc-100 / zinc-700 / zinc-200 |

Unread indicators use a restrained rose dot. Charts use distinct zinc shades. Decorative icons stay neutral.

## Application shell

The fixed white sidebar is 256px wide and collapses to a 64px icon rail on desktop. Mobile navigation uses the existing drawer behavior. Collapsed links retain accessible names and titles. The profile menu remains in the topbar.

The sticky topbar is 64px high, with a white/95 surface, a subtle backdrop blur, and a zinc-200 bottom border. It contains breadcrumbs, a workspace badge, an existing-route primary action, search, and the profile menu. Workspace visibility continues to follow existing permissions.

Search prompts are concise and retain accessible names. Sign-in fields have visible labels and no placeholder copy. Empty states and descriptions use direct operational language.

## Interaction and verification

Preserve keyboard focus, native form semantics, validation associations, live status announcements, disabled/pending states, and reduced-motion behavior. Tables scroll inside their containers on narrow screens. Authentication/session logic and backend functionality are outside this visual refactor.

The implementation is checked with the frontend test suite and synthetic-data browser coverage for employee, technician, and administrator routes on desktop and mobile.

## Supported screen composition

### Sign in and forced password change

- LAWFLAW branding and a compact form, with grayscale office photography on wide displays.
- Visible email/password labels, password visibility control with accessible state, inline error, and one primary action.
- Forced password change explains the 12–128 character policy, requires current/new password, and keeps Sign out available.
- Do not add forgot-password or activation links until APIs exist.

### Dashboard

Render only returned dashboard sections. Approved compositions:

- Personal: active tickets, waiting for my reply, awaiting confirmation, recent resolutions, assigned equipment, recent public updates.
- Technician: assigned active, eligible unassigned, resolved by me in period, assigned work, response/resolution SLA attention.
- Department-supervision scope: backlog, approvals assigned to me, aging over seven calendar days, recurring equipment issues.
- Triage: backlog, due work, breached work, workload distribution, response/resolution summaries, target attainment.
- Administrator: operational health summary, account-status counts, and configuration issue counts.

Use 3–4 relevant totals first, then recent work and attention panels. Do not show global ticket totals to an administrator unless the API returns authorized global data. A “New ticket” action may appear, but remains blocked from production completion until service/location lookups exist.

### My Tickets and Queue

- Page heading and permitted primary action.
- Compact filters: local search, status, type, date range, sort; queue uses only the same supported filters.
- Readable server-paginated rows with status and priority badges.
- Mobile record cards retain reference, title, status, priority, and time.
- No department filter is shown because ticket list/queue APIs do not accept it.

### New ticket

- One main form column with grouped service/request details, location, description, urgency, optional eligible assets, and optional follow-up.
- Service choice drives any later location/asset choices. Do not render this as production-ready until real service and location discovery APIs exist.
- Exactly one Submit ticket action. Preserve draft on backend relationship/configuration errors.

### Ticket detail

Desktop starts near a 2:1 conversation-to-side-panel ratio:

```text
Ticket header: reference, title, status, priority, authorized actions
├─ Main: public conversation, reply composer, attachments
│  └─ Staff-only internal notes/worklogs shown as a clearly separate mode
└─ Side: requester/service/location/assignment, asset snapshots, approval, SLA
   └─ Secondary sections: events and approval history
```

- Public conversation is the primary reading flow.
- Internal notes use an unmistakable staff-only label, icon, and different quiet background. Do not default a requester-facing reply to internal or vice versa.
- Use an Actions menu for uncommon transitions; keep the most likely permitted action visible.
- SLA panel uses server statuses, business seconds, due-authoritative flag, pause state, breach history, cycles, and reconciliation message. Never animate a browser-computed countdown as authoritative.
- Approval history is a structured section. Reroute only appears to triage and is disabled as a production control until eligible approver lookup exists.
- Attachment metadata and downloads remain protected actions; show scanning/pending state text.

### Approvals

- Focused inbox with pending first, safe ticket context, requester, priority, request date, and status.
- Decision opens a confirmation area with Approve/Reject and required rejection note.
- History distinguishes decided and superseded rounds. Do not expose triage-only supersede details to other viewers.
- Automatic fallback is explained only when an API result/error makes it relevant; it is not a user-selectable workflow.

### Assets

- Inventory uses filterable server-paginated table/cards and respects `OWN`, `SCOPED`, and `MANAGER` representations.
- Detail sections: identity/status/condition; viewer-appropriate custody; manager financial fields; lifecycle history; linked tickets.
- Manager commands are grouped by custody and lifecycle. Consequential state changes use confirmation with reason/reference.
- Create/edit/assign screens remain blocked until department/location/custodian lookups exist. Return and lifecycle commands can be built where their current safe choices are available.

### Notifications

- Header menu shows a short latest list and link to the full page.
- Page clearly distinguishes unread/read with text/weight, timestamp, title, and safe internal link.
- Use resource type/id to route to the Deskflow screen; do not navigate to the API URL returned in `resource.link`.
- No typing, live presence, push, or instant-delivery claim. Loading/refetch state should be honest.

### Reports

- Date/scope filters followed by precise summary tables.
- Separate current backlog/current overdue workload from completed-period measures.
- Place cohort, unit, sample size, exclusions, numerator/denominator, unanswered/unresolved, and reconciliation counts next to the metric.
- Render null as “No data,” never 0%.
- Simple charts are allowed only for returned categorical aggregates and must have a text/table equivalent. Trend charts and export require new APIs.

### Administration

- Separate focused pages for access grants, audit, and health.
- Access grants show recipient, capability, scope, active/revoked state, grant/revoke actors and times. Lifecycle is create/revoke, never edit. Create remains blocked without recipient/department lookup.
- Audit explorer supports only returned authentication/access actions and safe metadata. Do not hydrate it with extra entity calls.
- Health displays overall state plus component cards for database, worker, delivery, outbox, SLA scheduler, cleanup, storage, and backup. Preserve `healthy`, `degraded`, `unavailable`, `unknown`, and `not-configured` exactly, with observation times and diagnostic codes.
- No account, department, location, service, calendar, or SLA-policy settings page until the matching backend APIs exist.

## Accessibility acceptance requirements

- All controls and routes are keyboard reachable in a logical order; no keyboard trap outside an intentional modal.
- `:focus-visible` is never clipped by overflow or hidden beneath sticky UI.
- Sidebar drawer/dialog returns focus to its opener. Route changes move focus to the page heading or a deliberate main landmark.
- Use semantic landmarks, one page-level heading, real buttons/links, fieldsets/legends where groups need them, and table semantics where data is tabular.
- Status, priority, health, read state, selected state, validation, and SLA breach are understandable without color.
- Loading, mutation success/failure, pagination changes, and validation summaries have appropriate live announcements without excessive interruption.
- Support 200% browser zoom and narrow reflow without loss of controls/content. Header height is not fixed.
- Respect `prefers-reduced-motion`; suppress nonessential transitions and never use motion as the only state signal.
- Verify text contrast and non-text contrast in rendered components. Keep visible input labels, distinguishable control boundaries, and high-contrast keyboard focus states.

## Capabilities that need more API support

- Global search: no cross-resource endpoint.
- Trend charts: no time series.
- Live conversation: no WebSocket/SSE/presence/read receipts.
- Exports: no CSV or export-history endpoints.
- Service/location/department/user choice controls: missing discovery contracts; see the dependency register in [api-contract.md](api-contract.md).
- Knowledge base and satisfaction: no backend capabilities.

These dependencies should remain absent or explicitly disabled roadmap items, never represented by mock production widgets.

