import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { MoreVertical, UserRound, Pencil, KeyRound, Shield } from 'lucide-react'
import { activeGrants, canResetEmployeePassword } from './employeeUtils.js'

export default function EmployeeActionsMenu({ employee, currentUser, profilePath, onAction }) {
  const [position, setPosition] = useState(null)
  const buttonRef = useRef(null)
  const menuRef = useRef(null)
  const menuId = useId()
  const canReset = canResetEmployeePassword(employee, currentUser)
  const itemClass = 'flex h-9 w-full items-center gap-2.5 rounded-md px-3 text-left text-xs text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950 focus-visible:bg-zinc-100 focus-visible:outline-none'

  useEffect(() => {
    if (!position) return undefined
    menuRef.current?.querySelector('[role="menuitem"]')?.focus()
    function outside(event) {
      if (!buttonRef.current?.contains(event.target) && !menuRef.current?.contains(event.target)) setPosition(null)
    }
    function escape(event) {
      if (event.key === 'Escape') { event.preventDefault(); setPosition(null); buttonRef.current?.focus() }
    }
    function closeOnViewportChange(event) {
      if (!(event.target instanceof Node) || !menuRef.current?.contains(event.target)) setPosition(null)
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    window.addEventListener('resize', closeOnViewportChange)
    window.addEventListener('scroll', closeOnViewportChange, true)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
      window.removeEventListener('resize', closeOnViewportChange)
      window.removeEventListener('scroll', closeOnViewportChange, true)
    }
  }, [position])

  function toggle(event) {
    event.stopPropagation()
    if (position) { setPosition(null); return }
    const rect = buttonRef.current.getBoundingClientRect()
    const height = 8 + (canReset ? 4 : 3) * 36
    setPosition({
      left: Math.max(8, Math.min(rect.right - 224, window.innerWidth - 232)),
      top: rect.bottom + height + 6 <= window.innerHeight - 8 ? rect.bottom + 6 : Math.max(8, rect.top - height - 6),
    })
  }

  function choose(event, mode) {
    event.stopPropagation()
    setPosition(null)
    buttonRef.current?.focus()
    onAction(mode)
  }

  function keyboard(event) {
    event.stopPropagation()
    const items = [...menuRef.current.querySelectorAll('[role="menuitem"]')]
    const index = items.indexOf(document.activeElement)
    let next
    if (event.key === 'ArrowDown') next = (index + 1) % items.length
    if (event.key === 'ArrowUp') next = (index - 1 + items.length) % items.length
    if (event.key === 'Home') next = 0
    if (event.key === 'End') next = items.length - 1
    if (next !== undefined) { event.preventDefault(); items[next].focus() }
    if (event.key === 'Escape') { event.preventDefault(); setPosition(null); buttonRef.current?.focus() }
    if (event.key === 'Tab') { setPosition(null); buttonRef.current?.focus() }
  }

  return (
    <>
      <button ref={buttonRef} type="button" aria-label={`Actions for ${employee.displayName}`} aria-haspopup="menu" aria-expanded={Boolean(position)} aria-controls={position ? menuId : undefined}
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950"
        onClick={toggle} onKeyDown={event => { if (event.key === 'ArrowDown') { event.preventDefault(); if (!position) toggle(event) } }}>
        <MoreVertical className="h-4 w-4" aria-hidden="true" />
      </button>
      {position ? createPortal(
        <div ref={menuRef} id={menuId} role="menu" aria-label={`Actions for ${employee.displayName}`} onClick={event => event.stopPropagation()} onKeyDown={keyboard}
          className="fixed z-[100] w-56 rounded-xl border border-zinc-200 bg-white p-1 shadow-lg shadow-zinc-950/10" style={position}>
          <Link role="menuitem" className={itemClass} to={profilePath} onClick={event => { event.stopPropagation(); setPosition(null) }}><UserRound className="h-3.5 w-3.5" aria-hidden="true" />View Profile</Link>
          <button role="menuitem" type="button" className={itemClass} onClick={event => choose(event, 'edit')}><Pencil className="h-3.5 w-3.5" aria-hidden="true" />Edit Employee</button>
          {canReset ? <button role="menuitem" type="button" className={itemClass} onClick={event => choose(event, 'reset')}><KeyRound className="h-3.5 w-3.5" aria-hidden="true" />Reset Password</button> : null}
          <button role="menuitem" type="button" className={itemClass} onClick={event => choose(event, 'permissions')}><Shield className="h-3.5 w-3.5" aria-hidden="true" />Manage Permissions ({activeGrants(employee).length})</button>
        </div>, document.body,
      ) : null}
    </>
  )
}
