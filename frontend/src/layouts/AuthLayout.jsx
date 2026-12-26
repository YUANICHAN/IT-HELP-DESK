import { useEffect, useRef, useState } from 'react'
import { CircleHelp, LockKeyhole, X } from 'lucide-react'
import { Outlet } from 'react-router-dom'
import '../styles/auth.css'

function Brand() {
  return (
    <div className="auth-brand">
      <div className="auth-logo">
        <img
          alt="LAWFLAW"
          src={`${import.meta.env.BASE_URL}lawflaw-logo.webp`}
          width="1024"
          height="1024"
        />
      </div>
      <span className="auth-brand-divider" aria-hidden="true" />
      <span className="auth-brand-label">IT Help Desk</span>
    </div>
  )
}

export default function AuthLayout() {
  const [isHelpModalOpen, setIsHelpModalOpen] = useState(false)
  const helpDialog = useRef(null)

  useEffect(() => {
    if (isHelpModalOpen) helpDialog.current?.showModal()
    else if (helpDialog.current?.open) helpDialog.current.close()
  }, [isHelpModalOpen])

  return (
    <div className="auth-shell">
      <main className="auth-main">
        <header className="auth-main-header">
          <div className="auth-mobile-brand">
            <Brand />
          </div>
          <button
            className="auth-help-button"
            onClick={() => setIsHelpModalOpen(true)}
            type="button"
          >
            <CircleHelp size={17} aria-hidden="true" />
            <span>Need help?</span>
          </button>
        </header>

        <div className="auth-outlet">
          <Outlet context={{ openHelpModal: () => setIsHelpModalOpen(true) }} />
        </div>

        <footer className="auth-main-footer">
          <span>© {new Date().getFullYear()} LAWFLAW</span>
          <span className="auth-private-label">
            <LockKeyhole size={13} aria-hidden="true" />
            Authorized access only
          </span>
        </footer>
      </main>

      <dialog
        aria-labelledby="access-help-title"
        className="auth-help-dialog"
        onCancel={() => setIsHelpModalOpen(false)}
        onClose={() => setIsHelpModalOpen(false)}
        ref={helpDialog}
      >
        <div className="auth-dialog-heading">
          <div className="auth-section-icon">
            <CircleHelp size={22} aria-hidden="true" />
          </div>
          <button
            aria-label="Close access assistance"
            className="auth-dialog-close"
            onClick={() => setIsHelpModalOpen(false)}
            type="button"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <h2 className="text-sm font-semibold tracking-tight" id="access-help-title">Account access assistance</h2>
        <p>
          Contact your organization’s administrator for help with a locked
          account, a password reset, or access to this workspace.
        </p>
        <p className="auth-dialog-note">
          For a forgotten password, ask your administrator to set a temporary password.
          You will choose a new password when you sign in.
        </p>
        <button
          className="auth-dialog-done"
          onClick={() => setIsHelpModalOpen(false)}
          type="button"
        >
          Back to sign in
        </button>
      </dialog>
    </div>
  )
}
