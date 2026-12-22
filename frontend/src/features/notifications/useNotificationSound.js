import { useCallback, useEffect, useRef, useState } from 'react'

function storedPreference(userId) {
  try { return localStorage.getItem(`deskcore:alert-sound:${userId}`) !== 'off' } catch { return true }
}

export default function useNotificationSound(userId) {
  const [preference, setPreference] = useState(() => ({ userId, enabled: storedPreference(userId) }))
  const enabled = preference.userId === userId ? preference.enabled : storedPreference(userId)
  const contextRef = useRef(null)

  const unlock = useCallback(() => {
    const AudioContext = window.AudioContext || window.webkitAudioContext
    if (!AudioContext) return
    try {
      contextRef.current ||= new AudioContext()
      if (contextRef.current.state === 'suspended') void contextRef.current.resume().catch(() => {})
    } catch { /* Visual notifications remain available when browser audio is blocked. */ }
  }, [])

  useEffect(() => {
    if (!enabled) return
    if (navigator.userActivation?.hasBeenActive) unlock()
    document.addEventListener('pointerdown', unlock, { passive: true })
    document.addEventListener('keydown', unlock)
    return () => {
      document.removeEventListener('pointerdown', unlock)
      document.removeEventListener('keydown', unlock)
    }
  }, [enabled, unlock])

  useEffect(() => () => {
    if (contextRef.current) void contextRef.current.close().catch(() => {})
    contextRef.current = null
  }, [])

  const toggle = useCallback(() => {
    const next = !enabled
    setPreference({ userId, enabled: next })
    try { localStorage.setItem(`deskcore:alert-sound:${userId}`, next ? 'on' : 'off') } catch { /* Session preference still applies. */ }
    if (next) unlock()
  }, [enabled, userId, unlock])

  const playCritical = useCallback(() => {
    const context = contextRef.current
    if (!enabled || !context || context.state !== 'running') return
    // A brief two-pulse alert; never loop or change the system volume.
    try {
      for (const offset of [0, 0.24]) {
        const start = context.currentTime + offset
        const oscillator = context.createOscillator()
        const gain = context.createGain()
        oscillator.type = 'sine'
        oscillator.frequency.setValueAtTime(220, start)
        oscillator.frequency.exponentialRampToValueAtTime(150, start + 0.14)
        gain.gain.setValueAtTime(0.001, start)
        gain.gain.exponentialRampToValueAtTime(0.08, start + 0.02)
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18)
        oscillator.connect(gain)
        gain.connect(context.destination)
        oscillator.start(start)
        oscillator.stop(start + 0.2)
        oscillator.onended = () => { oscillator.disconnect(); gain.disconnect() }
      }
    } catch { /* Sound failure must not interrupt notification delivery. */ }
  }, [enabled])

  return { enabled, toggle, playCritical }
}
