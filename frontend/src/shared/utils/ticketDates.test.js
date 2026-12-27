import { describe, expect, it } from 'vitest'
import { createdDateFilters, manilaDateKey } from './ticketDates.js'

describe('ticket creation dates in Manila', () => {
  it('changes the calendar day at Manila midnight rather than UTC midnight', () => {
    expect(manilaDateKey(new Date('2026-12-26T15:59:59.999Z'))).toBe('2026-12-26')
    expect(manilaDateKey(new Date('2026-12-26T16:00:00.000Z'))).toBe('2026-12-27')
    expect(manilaDateKey(new Date('2026-12-31T16:00:00.000Z'))).toBe('2027-01-01')
  })

  it('includes the entire current Manila day without including either adjacent day', () => {
    expect(createdDateFilters('TODAY', '', '', '2026-12-27')).toEqual({
      filters: { from: '2026-12-26T16:00:00.000Z', to: '2026-12-27T15:59:59.999Z' }, error: null,
    })
  })

  it('includes the full end date across month and leap-day boundaries', () => {
    expect(createdDateFilters('RANGE', '2028-02-29', '2028-03-01').filters).toEqual({
      from: '2028-02-28T16:00:00.000Z', to: '2028-03-01T15:59:59.999Z',
    })
  })

  it.each([['', '2026-12-27'], ['2026-12-27', ''], ['2026-12-28', '2026-12-27'], ['2026-02-30', '2026-03-01']])(
    'rejects incomplete, reversed, or invalid dates (%s through %s)', (from, to) => {
      const result = createdDateFilters('RANGE', from, to)
      expect(result.error).toBeTruthy()
      expect(result.filters).toEqual({})
    },
  )

  it('leaves all dates unrestricted even when an earlier range was invalid', () => {
    expect(createdDateFilters('ALL', '2026-12-28', '2026-12-27')).toEqual({ filters: {}, error: null })
  })
})
