import { useCallback, useEffect, useRef, useState } from 'react'

function storedPreference(userId) {
  try { return localStorage.getItem(`deskcore:alert-sound:${userId}`) !== 'off' } catch { return true }
}

export default function useNotificationSound(userId) {
  const [preference, setPreference] = useState(() => ({ userId, enabled: storedPreference(userId) }))
  const [audioState, setAudioState] = useState({ userId: null, ready: false })
  const enabled = Boolean(userId) && (preference.userId === userId ? preference.enabled : storedPreference(userId))
  const ready = audioState.userId === userId && audioState.ready
  const contextRef = useRef(null)
  const sources = useRef(new Set())

  const stopCritical = useCallback(() => {
    for (const source of sources.current) {
      try { source.oscillator.stop() } catch { /* Already ended or not started. */ }
      try { source.oscillator.disconnect() } catch { /* Already disconnected. */ }
      try { source.gain.disconnect() } catch { /* Already disconnected. */ }
    }
    sources.current.clear()
  }, [])

  const unlock = useCallback(() => {
    const AudioContext = window.AudioContext || window.webkitAudioContext
    if (!AudioContext || !userId) return
    try {
      const context = contextRef.current ||= new AudioContext()
      const update = () => {
        if (contextRef.current === context) setAudioState({ userId, ready: context.state === 'running' })
      }
      context.onstatechange = update
      if (context.state === 'suspended') void context.resume().then(update).catch(() => {})
      else update()
    } catch { /* The banner remains available when browser audio is blocked. */ }
  }, [userId])

  useEffect(() => {
    if (!enabled) return undefined
    if (navigator.userActivation?.hasBeenActive) queueMicrotask(unlock)
    document.addEventListener('pointerdown', unlock, { passive: true })
    document.addEventListener('keydown', unlock)
    return () => {
      document.removeEventListener('pointerdown', unlock)
      document.removeEventListener('keydown', unlock)
    }
  }, [enabled, unlock])

  useEffect(() => () => {
    stopCritical()
    const context = contextRef.current
    contextRef.current = null
    if (context) {
      context.onstatechange = null
      void context.close().catch(() => {})
    }
  }, [userId, stopCritical])

  const toggle = useCallback(() => {
    const next = !enabled
    setPreference({ userId, enabled: next })
    try { localStorage.setItem(`deskcore:alert-sound:${userId}`, next ? 'on' : 'off') } catch { /* Session preference still applies. */ }
    if (next) unlock()
    else stopCritical()
  }, [enabled, userId, unlock, stopCritical])

  const playCritical = useCallback(({ escalated = false } = {}) => {
    const context = contextRef.current
    if (!enabled || !context || context.state !== 'running') return false
    try {
      for (const [index, offset] of [0, 0.24].entries()) {
        const start = context.currentTime + offset
        const oscillator = context.createOscillator()
        const gain = context.createGain()
        const source = { oscillator, gain }
        sources.current.add(source)
        oscillator.type = escalated ? 'triangle' : 'sine'
        const frequency = escalated ? [660, 880][index] : 220
        oscillator.frequency.setValueAtTime(frequency, start)
        if (!escalated) oscillator.frequency.exponentialRampToValueAtTime(150, start + 0.14)
        gain.gain.setValueAtTime(0.001, start)
        gain.gain.exponentialRampToValueAtTime(0.08, start + 0.02)
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18)
        oscillator.connect(gain)
        gain.connect(context.destination)
        oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); sources.current.delete(source) }
        oscillator.start(start)
        oscillator.stop(start + 0.2)
      }
      return true
    } catch {
      stopCritical()
      return false
    }
  }, [enabled, stopCritical])

  return { enabled, ready, toggle, playCritical, stopCritical }
}
