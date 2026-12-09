import { AlertOctagon, ArrowDown, ArrowUp, Minus } from 'lucide-react'
import Badge from './Badge.jsx'

const TICKET_STATUS_TONES = {
  Open: { tone: 'info', dot: 'bg-primary' },
  'In Progress': { tone: 'info', dot: 'bg-primary-hover' },
  Pending: { tone: 'warning', dot: 'bg-warning' },
  Resolved: { tone: 'success', dot: 'bg-success' },
  Closed: { tone: 'neutral', dot: 'bg-text-secondary' },
}

const PRIORITY_CONFIG = {
  Critical: { tone: 'danger', Icon: AlertOctagon },
  High: { tone: 'warning', Icon: ArrowUp },
  Medium: { tone: 'info', Icon: Minus },
  Low: { tone: 'neutral', Icon: ArrowDown },
}

const ASSET_STATUS_TONES = {
  Active: 'success',
  'In Stock': 'info',
  'In Maintenance': 'warning',
  Retired: 'neutral',
}

const CONDITION_TONES = {
  Excellent: 'success',
  Good: 'neutral',
  Fair: 'warning',
  'Needs Repair': 'danger',
}

export function TicketStatusBadge({ status = 'Open', className = '' }) {
  const config = TICKET_STATUS_TONES[status] || TICKET_STATUS_TONES.Open
  return (
    <Badge tone={config.tone} className={`gap-1.5 ${className}`}>
      <span className={`size-1.5 rounded-full ${config.dot}`} />
      {status}
    </Badge>
  )
}

export function PriorityBadge({ priority = 'Medium', className = '' }) {
  const config = PRIORITY_CONFIG[priority] || PRIORITY_CONFIG.Medium
  const { Icon } = config
  return (
    <Badge tone={config.tone} className={`gap-1 ${className}`}>
      <Icon className="size-3.5" />
      {priority}
    </Badge>
  )
}

export function AssetStatusBadge({ status = 'Active', className = '' }) {
  const tone = ASSET_STATUS_TONES[status] || 'neutral'
  return (
    <Badge tone={tone} className={className}>
      {status}
    </Badge>
  )
}

export function ConditionBadge({ condition = 'Good', className = '' }) {
  const tone = CONDITION_TONES[condition] || 'neutral'
  return (
    <Badge tone={tone} className={className}>
      {condition}
    </Badge>
  )
}