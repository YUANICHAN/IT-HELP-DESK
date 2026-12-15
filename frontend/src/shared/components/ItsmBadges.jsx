import { AlertOctagon, ArrowDown, ArrowUp, Minus } from 'lucide-react'
import Badge from './Badge.jsx'

const TICKET_STATUS_CONFIG = {
  NEW: { label: 'New', tone: 'info', dot: 'bg-sky-600' },
  OPEN: { label: 'Open', tone: 'info', dot: 'bg-sky-600' },
  TRIAGED: { label: 'Triaged', tone: 'info', dot: 'bg-sky-600' },
  ASSIGNED: { label: 'Assigned', tone: 'neutral', dot: 'bg-zinc-500' },
  IN_PROGRESS: { label: 'In Progress', tone: 'info', dot: 'bg-sky-700' },
  WAITING_APPROVAL: { label: 'Waiting Approval', tone: 'warning', dot: 'bg-amber-500' },
  WAITING_REQUESTER: { label: 'Waiting Requester', tone: 'warning', dot: 'bg-amber-500' },
  WAITING_VENDOR: { label: 'Waiting Vendor', tone: 'warning', dot: 'bg-amber-500' },
  PENDING: { label: 'Pending', tone: 'warning', dot: 'bg-amber-500' },
  RESOLVED: { label: 'Resolved', tone: 'success', dot: 'bg-emerald-600' },
  CLOSED: { label: 'Closed', tone: 'neutral', dot: 'bg-zinc-500' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral', dot: 'bg-zinc-400' },
}

const PRIORITY_CONFIG = {
  CRITICAL: { label: 'Critical', tone: 'danger', Icon: AlertOctagon },
  HIGH: { label: 'High', tone: 'warning', Icon: ArrowUp },
  MEDIUM: { label: 'Medium', tone: 'neutral', Icon: Minus },
  P1: { label: 'Critical', tone: 'danger', Icon: AlertOctagon },
  P2: { label: 'High', tone: 'warning', Icon: ArrowUp },
  P3: { label: 'Medium', tone: 'neutral', Icon: Minus },
  P4: { label: 'Low', tone: 'neutral', Icon: ArrowDown },
  LOW: { label: 'Low', tone: 'neutral', Icon: ArrowDown },
}

const ASSET_STATUS_CONFIG = {
  ACTIVE: { label: 'Active', tone: 'success' },
  IN_USE: { label: 'Active', tone: 'success' },
  IN_STOCK: { label: 'In Stock', tone: 'success' },
  AVAILABLE: { label: 'In Stock', tone: 'success' },
  ASSIGNED: { label: 'Assigned', tone: 'neutral' },
  UNDER_REPAIR: { label: 'In Repair', tone: 'warning' },
  LOST: { label: 'Lost', tone: 'danger' },
  IN_MAINTENANCE: { label: 'In Maintenance', tone: 'warning' },
  RETIRED: { label: 'Retired', tone: 'neutral' },
  DISPOSED: { label: 'Disposed', tone: 'neutral' },
}

const CONDITION_TONES = {
  EXCELLENT: { label: 'Excellent', tone: 'success' },
  GOOD: { label: 'Good', tone: 'neutral' },
  FAIR: { label: 'Fair', tone: 'warning' },
  NEEDS_REPAIR: { label: 'Needs Repair', tone: 'danger' },
  DAMAGED: { label: 'Damaged', tone: 'danger' },
  UNSERVICEABLE: { label: 'Unserviceable', tone: 'danger' },
  LOST: { label: 'Lost', tone: 'danger' },
}

function normalizeKey(value) {
  return String(value || '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_')
}

function humanize(value) {
  return String(value || '')
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

export function TicketStatusBadge({ status = 'NEW', className = '' }) {
  const key = normalizeKey(status)
  const config = TICKET_STATUS_CONFIG[key] || {
    label: humanize(status),
    tone: 'info',
    dot: 'bg-sky-600',
  }
  return (
    <Badge tone={config.tone} className={`gap-1.5 ${className}`}>
      <span className={`size-1.5 rounded-full ${config.dot}`} />
      {config.label}
    </Badge>
  )
}

export function PriorityBadge({ priority = 'MEDIUM', className = '' }) {
  const key = normalizeKey(priority)
  const config = PRIORITY_CONFIG[key] || {
    label: humanize(priority),
    tone: 'info',
    Icon: Minus,
  }
  const { Icon } = config
  return (
    <Badge tone={config.tone} className={`gap-1 ${className}`}>
      <Icon className="size-3.5" />
      {config.label}
    </Badge>
  )
}

export function AssetStatusBadge({ status = 'ACTIVE', className = '' }) {
  const key = normalizeKey(status)
  const config = ASSET_STATUS_CONFIG[key] || {
    label: humanize(status),
    tone: 'neutral',
  }
  return (
    <Badge tone={config.tone} className={className}>
      {config.label}
    </Badge>
  )
}

export function ConditionBadge({ condition = 'GOOD', className = '' }) {
  const key = normalizeKey(condition)
  const config = CONDITION_TONES[key] || {
    label: humanize(condition),
    tone: 'neutral',
  }
  return (
    <Badge tone={config.tone} className={className}>
      {config.label}
    </Badge>
  )
}
