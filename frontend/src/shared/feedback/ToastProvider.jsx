import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CheckCircle2, HeartPulse, Info, X } from 'lucide-react'
import IconButton from '../components/IconButton.jsx'
import { ToastContext } from './ToastContext.js'

const toneClasses = {
  success: '[&_.toast-icon]:text-success',
  info: '[&_.toast-icon]:text-primary',
  critical: 'border-rose-200 [&_.toast-icon]:text-rose-600',
  danger: 'border-rose-200 [&_.toast-icon]:text-rose-600',
}

function Toast({ duration, id, message, description, actionLabel, onAction, onDismiss, tone }) {
  useEffect(() => {
    const timeout = window.setTimeout(() => onDismiss(id), duration)
    return () => window.clearTimeout(timeout)
  }, [duration, id, onDismiss])

  const Icon = tone === 'critical' ? HeartPulse : tone === 'success' ? CheckCircle2 : Info

  return (
    <div
      className={[
        'pointer-events-auto grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-card border border-border-strong bg-surface p-3 text-text ',
        toneClasses[tone],
      ].join(' ')}
      role={tone === 'critical' ? 'alert' : 'status'}
    >
      <Icon aria-hidden="true" className={`toast-icon size-5 ${tone === 'critical' ? 'motion-safe:animate-[pulse_1.2s_ease-in-out_3]' : ''}`} />
      <div className="min-w-0 text-xs">
        <p className="font-medium text-zinc-950">{message}</p>
        {description ? <p className="mt-1 text-zinc-500">{description}</p> : null}
        {actionLabel && onAction ? (
          <button type="button" onClick={() => { onAction(); onDismiss(id) }} className="mt-2 font-medium text-zinc-900 underline underline-offset-2">{actionLabel}</button>
        ) : null}
      </div>
      <IconButton label="Dismiss notification" onClick={() => onDismiss(id)} variant="ghost">
        <X aria-hidden="true" />
      </IconButton>
    </div>
  )
}

export default function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const nextId = useRef(0)

  const dismissToast = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const showToast = useCallback((message, options = {}) => {
    const toast = {
      id: nextId.current,
      message,
      tone: options.tone || 'success',
      duration: options.duration || 3500,
      description: options.description,
      actionLabel: options.actionLabel,
      onAction: options.onAction,
    }
    nextId.current += 1
    setToasts((current) => [...current.slice(-2), toast])
    return toast.id
  }, [])

  const value = useMemo(
    () => ({ dismissToast, showToast }),
    [dismissToast, showToast],
  )

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-label="Notifications"
        className="pointer-events-none fixed right-4 bottom-4 z-[1100] grid w-[min(calc(100%_-_2rem),24rem)] gap-2"
      >
        {toasts.map((toast) => (
          <Toast key={toast.id} onDismiss={dismissToast} {...toast} />
        ))}
      </div>
    </ToastContext.Provider>
  )
}
