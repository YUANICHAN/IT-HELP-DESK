import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CriticalAlertSchedule, needsCriticalAcknowledgement } from './criticalAlertSchedule.js'

const ticket = { id: 'critical-1', reference: 'TKT-0001', urgency: 'CRITICAL', status: 'NEW', acknowledgedAt: null, assignedTo: null }

beforeEach(() => sessionStorage.clear())

describe('critical chime schedule', () => {
  it('chimes immediately, repeats at 45 seconds, escalates only the sixth chime, and stops at six', () => {
    const schedule = new CriticalAlertSchedule('user-1')
    const play = vi.fn(() => true)
    const notify = vi.fn(() => true)
    const options = { enabled: true, ready: true, play, desktopEnabled: true, notify }
    expect(schedule.advance([ticket], { ...options, now: 0 })[ticket.id]).toMatchObject({ count: 1, remainingSeconds: 45 })
    schedule.advance([ticket], { ...options, now: 44999 })
    expect(play).toHaveBeenCalledTimes(1)
    for (let count = 1; count < 6; count += 1) schedule.advance([ticket], { ...options, now: count * 45000 })
    expect(play).toHaveBeenCalledTimes(6)
    expect(play.mock.calls.map(([input]) => input.escalated)).toEqual([false, false, false, false, false, true])
    expect(notify).toHaveBeenCalledTimes(1)
    expect(schedule.advance([ticket], { ...options, now: 900000 })[ticket.id]).toMatchObject({ count: 6, nextAt: null })
    expect(play).toHaveBeenCalledTimes(6)
    const restored = new CriticalAlertSchedule('user-1')
    restored.advance([ticket], { ...options, now: 1000000 })
    expect(play).toHaveBeenCalledTimes(6)
  })

  it('respects mute and autoplay, coalesces simultaneous tickets, and never catches up missed chimes in a burst', () => {
    const schedule = new CriticalAlertSchedule('user-1')
    const play = vi.fn(() => true)
    const options = { enabled: false, ready: true, play, desktopEnabled: false, notify: vi.fn() }
    schedule.advance([ticket], { ...options, now: 0 })
    schedule.advance([ticket], { ...options, enabled: true, ready: false, now: 45000 })
    expect(play).not.toHaveBeenCalled()
    const tickets = [ticket, { ...ticket, id: 'critical-2' }]
    const progress = schedule.advance(tickets, { ...options, enabled: true, now: 46000 })
    expect(play).toHaveBeenCalledTimes(1)
    expect(Object.values(progress).map(record => record.count)).toEqual([1, 1])
    schedule.advance(tickets, { ...options, enabled: true, now: 600000 })
    expect(play).toHaveBeenCalledTimes(2)
    expect(schedule.records.get(ticket.id).count).toBe(2)
  })

  it('drops acknowledged, assigned, resolved, cancelled, and non-CRITICAL tickets', () => {
    for (const changes of [{ acknowledgedAt: '2026-12-26T08:00:00Z' }, { assignedTo: 'tech-1' }, { status: 'RESOLVED' }, { status: 'CLOSED' }, { status: 'CANCELLED' }, { urgency: 'HIGH', priority: 'P1' }]) {
      expect(needsCriticalAcknowledgement({ ...ticket, ...changes })).toBe(false)
    }
    const play = vi.fn(() => true)
    const schedule = new CriticalAlertSchedule('user-1')
    const options = { enabled: true, ready: true, play, desktopEnabled: false, notify: vi.fn() }
    schedule.advance([ticket], { ...options, now: 0 })
    expect(schedule.advance([{ ...ticket, acknowledgedAt: 'now' }], { ...options, now: 45000 })).toEqual({})
    expect(play).toHaveBeenCalledTimes(1)
  })

  it('does not consume the cap when audio fails and isolates progress per user', () => {
    const options = { enabled: true, ready: true, play: vi.fn(() => false), desktopEnabled: false, notify: vi.fn() }
    const schedule = new CriticalAlertSchedule('user-1')
    expect(schedule.advance([ticket], { ...options, now: 0 })[ticket.id].count).toBe(0)
    options.play.mockReturnValue(true)
    schedule.advance([ticket], { ...options, now: 1000 })
    const other = new CriticalAlertSchedule('user-2')
    expect(other.advance([ticket], { ...options, now: 2000 })[ticket.id].count).toBe(1)
  })
})
