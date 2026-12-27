import { useCallback, useEffect, useRef, useState } from 'react'

function permission() {
  try { return typeof window.Notification === 'function' ? window.Notification.permission : 'unsupported' } catch { return 'unsupported' }
}

function preference(userId) {
  try { return localStorage.getItem(`deskcore:desktop-alerts:${userId}`) !== 'off' } catch { return true }
}

export default function useDesktopNotifications(userId, onOpen) {
  const [status, setStatus] = useState(permission)
  const [setting, setSetting] = useState(() => ({ userId, enabled: preference(userId) }))
  const [requesting, setRequesting] = useState(false)
  const openRef = useRef(onOpen)
  const instances = useRef(new Map())
  useEffect(() => { openRef.current = onOpen }, [onOpen])
  const enabled = Boolean(userId) && status === 'granted' && (setting.userId === userId ? setting.enabled : preference(userId))

  const closeInactive = useCallback(ids => {
    const active = new Set(ids)
    for (const [id, notification] of instances.current) {
      if (active.has(id)) continue
      notification.onclick = null
      notification.onclose = null
      try { notification.close() } catch { /* Browser already closed it. */ }
      instances.current.delete(id)
    }
  }, [])

  useEffect(() => {
    function refreshPermission() { setStatus(permission()) }
    window.addEventListener('focus', refreshPermission)
    return () => { window.removeEventListener('focus', refreshPermission); closeInactive([]) }
  }, [userId, closeInactive])

  const toggle = useCallback(async () => {
    const current = permission()
    if (current === 'unsupported' || current === 'denied' || requesting) return
    setStatus(current)
    if (current !== 'granted') {
      setRequesting(true)
      try {
        const result = await window.Notification.requestPermission()
        setStatus(result)
        if (result !== 'granted') return
      } catch { setStatus(permission()); return } finally { setRequesting(false) }
    }
    const next = !enabled
    setSetting({ userId, enabled: next })
    try { localStorage.setItem(`deskcore:desktop-alerts:${userId}`, next ? 'on' : 'off') } catch { /* Session preference still applies. */ }
    if (!next) closeInactive([])
  }, [userId, enabled, requesting, closeInactive])

  const notify = useCallback(ticket => {
    if (!enabled || permission() !== 'granted') return false
    try {
      const notification = new window.Notification(`CRITICAL: ${ticket.reference}`, {
        body: `${ticket.requesterName || 'Unknown requester'} — ${ticket.title}`,
        tag: ticket.id, requireInteraction: true, silent: true,
      })
      instances.current.get(ticket.id)?.close()
      instances.current.set(ticket.id, notification)
      notification.onclick = () => {
        try { window.focus() } catch { /* Focus can be denied by the browser. */ }
        openRef.current(ticket)
        notification.close()
        instances.current.delete(ticket.id)
      }
      notification.onclose = () => { if (instances.current.get(ticket.id) === notification) instances.current.delete(ticket.id) }
      return true
    } catch { return false }
  }, [enabled])

  return { supported: status !== 'unsupported', permission: status, enabled, requesting, toggle, notify, closeInactive }
}
