import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ToastProvider from '../../shared/feedback/ToastProvider.jsx'
import useNotificationAlerts from './useNotificationAlerts.js'
import useDesktopNotifications from './useDesktopNotifications.js'
import useNotificationSound from './useNotificationSound.js'

const ticket = { id: 'ticket-critical', urgency: 'CRITICAL', status: 'NEW', reference: 'TKT-0001', title: 'Network outage', requesterName: 'Alex Rivera' }
const emptyNotifications = []

beforeEach(() => { sessionStorage.clear(); localStorage.clear() })
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('critical alert lifecycle', () => {
  it('clears repeat timers on acknowledgement, mute, and unmount and stops at the cap', () => {
    vi.useFakeTimers()
    const play = vi.fn(() => true)
    const stop = vi.fn()
    const desktop = { enabled: false, notify: vi.fn(), closeInactive: vi.fn() }
    const { result, rerender, unmount } = renderHook(({ tickets, enabled = true }) => useNotificationAlerts({
      userId: 'staff-1', query: { isSuccess: false }, notifications: emptyNotifications,
      onOpen: vi.fn(), playCritical: play, stopCritical: stop, soundEnabled: enabled,
      soundReady: true, criticalTickets: tickets, desktop,
    }), { initialProps: { tickets: [ticket] }, wrapper: ToastProvider })
    act(() => vi.advanceTimersByTime(0))
    expect(play).toHaveBeenCalledTimes(1)
    act(() => vi.advanceTimersByTime(45000))
    expect(play).toHaveBeenCalledTimes(2)
    expect(result.current.progress[ticket.id].count).toBe(2)
    rerender({ tickets: [ticket], enabled: false })
    act(() => vi.advanceTimersByTime(90000))
    expect(play).toHaveBeenCalledTimes(2)
    rerender({ tickets: [ticket], enabled: true })
    act(() => vi.advanceTimersByTime(0))
    act(() => vi.advanceTimersByTime(180000))
    expect(play).toHaveBeenCalledTimes(6)
    expect(vi.getTimerCount()).toBe(0)
    rerender({ tickets: [{ ...ticket, acknowledgedAt: 'now' }], enabled: true })
    act(() => vi.advanceTimersByTime(0))
    expect(result.current.activeTickets).toHaveLength(0)
    expect(desktop.closeInactive).toHaveBeenLastCalledWith([])
    unmount()
    expect(stop).toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('schedules a sharper final two-tone chime and cancels sources on mute and closes context on unmount', () => {
    const oscillators = []
    const close = vi.fn(async () => {})
    vi.stubGlobal('AudioContext', class {
      state = 'running'; currentTime = 0; destination = {}
      close = close
      createOscillator() {
        const source = { type: '', frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }, connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn() }
        oscillators.push(source)
        return source
      }
      createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, disconnect() {} } }
    })
    const { result, unmount } = renderHook(() => useNotificationSound('staff-1'))
    act(() => document.dispatchEvent(new Event('pointerdown')))
    expect(result.current.ready).toBe(true)
    act(() => { expect(result.current.playCritical({ escalated: true })).toBe(true) })
    expect(oscillators.map(source => source.frequency.setValueAtTime.mock.calls[0][0])).toEqual([660, 880])
    expect(oscillators.every(source => source.type === 'triangle')).toBe(true)
    act(() => result.current.toggle())
    expect(result.current.enabled).toBe(false)
    expect(oscillators.every(source => source.stop.mock.calls.length === 2)).toBe(true)
    expect(result.current.playCritical()).toBe(false)
    unmount()
    expect(close).toHaveBeenCalledTimes(1)
  })
})

describe('desktop critical notifications', () => {
  function desktopMock(initialPermission = 'default', throws = false) {
    const instances = []
    class DesktopNotification {
      static permission = initialPermission
      static requestPermission = vi.fn(async () => { DesktopNotification.permission = 'granted'; return 'granted' })
      close = vi.fn()
      constructor(title, options) {
        if (throws) throw new Error('Unavailable on this platform')
        this.title = title; this.options = options; instances.push(this)
      }
    }
    vi.stubGlobal('Notification', DesktopNotification)
    return { instances, DesktopNotification }
  }

  it('requests permission only on opt-in, creates a persistent tagged toast, focuses/navigates, and cleans up', async () => {
    const { instances, DesktopNotification } = desktopMock()
    const open = vi.fn()
    const focus = vi.spyOn(window, 'focus').mockImplementation(() => {})
    const { result, unmount } = renderHook(() => useDesktopNotifications('staff-1', open))
    expect(DesktopNotification.requestPermission).not.toHaveBeenCalled()
    await act(async () => { await result.current.toggle() })
    expect(DesktopNotification.requestPermission).toHaveBeenCalledTimes(1)
    act(() => { expect(result.current.notify(ticket)).toBe(true) })
    expect(instances[0].title).toBe('CRITICAL: TKT-0001')
    expect(instances[0].options).toEqual({ body: 'Alex Rivera — Network outage', tag: ticket.id, requireInteraction: true, silent: true })
    act(() => instances[0].onclick())
    expect(focus).toHaveBeenCalledTimes(1)
    expect(open).toHaveBeenCalledWith(ticket)
    act(() => { result.current.notify(ticket); result.current.closeInactive([]) })
    expect(instances[1].close).toHaveBeenCalled()
    act(() => result.current.notify(ticket))
    unmount()
    expect(instances[2].close).toHaveBeenCalled()
    expect(instances[2].onclick).toBeNull()
  })

  it.each(['denied', 'unsupported'])('handles %s desktop alerts without throwing or prompting', async status => {
    const mock = status === 'denied' ? desktopMock('denied') : null
    if (!mock) vi.stubGlobal('Notification', undefined)
    const { result, unmount } = renderHook(() => useDesktopNotifications('staff-1', vi.fn()))
    await act(async () => { await result.current.toggle() })
    expect(result.current.enabled).toBe(false)
    expect(result.current.notify(ticket)).toBe(false)
    if (mock) expect(mock.DesktopNotification.requestPermission).not.toHaveBeenCalled()
    unmount()
  })

  it('handles notification constructor failures without disrupting the app', () => {
    desktopMock('granted', true)
    const { result, unmount } = renderHook(() => useDesktopNotifications('staff-1', vi.fn()))
    expect(result.current.notify(ticket)).toBe(false)
    unmount()
  })
})
