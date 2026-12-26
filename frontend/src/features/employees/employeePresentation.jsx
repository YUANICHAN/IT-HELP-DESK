import { useState } from 'react'
import Badge from '../../shared/components/Badge.jsx'
import { normalizeRole } from '../../shared/config/navigation.js'

export function EmployeeAvatar({ employee, large = false }) {
  const [failedUrl, setFailedUrl] = useState(null)
  const size = large ? 'h-16 w-16 rounded-2xl text-lg' : 'h-8 w-8 rounded-lg text-[11px]'
  if (employee.avatarUrl && employee.avatarUrl !== failedUrl) {
    return <img src={employee.avatarUrl} alt="" onError={() => setFailedUrl(employee.avatarUrl)} className={`${size} shrink-0 border border-zinc-200 object-cover`} />
  }
  const initials = (employee.displayName || '').trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase()).join('') || 'U'
  return <span aria-hidden="true" className={`${size} flex shrink-0 items-center justify-center border border-zinc-200 bg-zinc-100 font-semibold text-zinc-700`}>{initials}</span>
}

export function EmployeeRoleBadge({ role }) {
  return <Badge className="bg-zinc-50 font-mono uppercase">{normalizeRole(role)}</Badge>
}

export function EmployeeStatusBadge({ status }) {
  return <Badge tone={status === 'ACTIVE' ? 'success' : 'warning'}>{status === 'ACTIVE' ? 'Active' : status === 'DISABLED' ? 'Inactive' : status === 'INVITED' ? 'Invited' : 'Inactive'}</Badge>
}
