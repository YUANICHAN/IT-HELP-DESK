export const TICKET_TIME_ZONE = 'Asia/Manila'

const dayFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: TICKET_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
})

export function manilaDateKey(date = new Date()) {
  const parts = Object.fromEntries(dayFormatter.formatToParts(date).map(part => [part.type, part.value]))
  return `${parts.year}-${parts.month}-${parts.day}`
}

export function createdDateFilters(mode, start, end, today = manilaDateKey()) {
  if (mode === 'ALL') return { filters: {}, error: null }
  const fromDay = mode === 'TODAY' ? today : start
  const toDay = mode === 'TODAY' ? today : end
  if (!fromDay || !toDay) return { filters: {}, error: 'Choose both a start date and an end date.' }
  const validDay = day => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false
    const parsed = new Date(`${day}T00:00:00.000+08:00`)
    return !Number.isNaN(parsed.getTime()) && manilaDateKey(parsed) === day
  }
  if (!validDay(fromDay) || !validDay(toDay)) return { filters: {}, error: 'Choose valid calendar dates.' }
  if (fromDay > toDay) return { filters: {}, error: 'The start date must be on or before the end date.' }
  // The existing API includes both endpoints. Include the entire final Manila day.
  return {
    filters: {
      from: new Date(`${fromDay}T00:00:00.000+08:00`).toISOString(),
      to: new Date(`${toDay}T23:59:59.999+08:00`).toISOString(),
    },
    error: null,
  }
}
