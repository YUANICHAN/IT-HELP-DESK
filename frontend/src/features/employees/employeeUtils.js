export function activeGrants(employee) {
  return (employee?.grants || []).filter(grant => !grant.revokedAt && grant.status !== 'REVOKED' && grant.isActive !== false)
}

export function canResetEmployeePassword(employee, currentUser) {
  return employee?.status === 'ACTIVE' && employee.id !== currentUser?.id
}

export function formatEmployeeDate(value, fallback = 'Not recorded') {
  if (!value) return fallback
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? fallback : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}
