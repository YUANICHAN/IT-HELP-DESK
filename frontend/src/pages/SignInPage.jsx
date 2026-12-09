import { Navigate, useLocation, useNavigate, useOutletContext } from 'react-router-dom'
import SignInForm from '../features/auth/SignInForm.jsx'
import { safeReturnPath } from '../features/auth/returnPath.js'
import { useAuth } from '../features/auth/useAuth.js'
import { env } from '../shared/config/env.js'

export default function SignInPage() {
  const auth = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const outletContext = useOutletContext()
  const returnPath = safeReturnPath(location.state?.from)

  if (auth.isAuthenticated) {
    return (
      <Navigate
        replace
        state={auth.user.mustChangePassword ? { from: returnPath } : undefined}
        to={auth.user.mustChangePassword ? '/change-password' : returnPath}
      />
    )
  }

  async function handleSuccess(identity) {
    await auth.establishSession(identity)
    if (identity.user.mustChangePassword) {
      navigate('/change-password', { replace: true, state: { from: returnPath } })
    } else {
      navigate(returnPath, { replace: true })
    }
  }

  return (
    <section
      aria-labelledby="sign-in-title"
      className="bg-white border border-[#E7EAF0] rounded-[9px] p-7 sm:p-8 shadow-[0_1px_3px_rgba(16,24,40,0.04)]"
    >
      <div className="mb-6 grid gap-1.5">
        <p className="text-[11px] font-bold tracking-[0.06em] text-[#2563EB] uppercase">
          Secure access
        </p>
        <h1
          className="text-[22px] font-semibold tracking-tight text-[#172033]"
          id="sign-in-title"
        >
          Sign in to {env.appName}
        </h1>
        <p className="text-[14px] text-[#667085]">
          Use your organization account to continue.
        </p>
      </div>

      {auth.sessionNotice ? (
        <div
          className={[
            'mb-5 rounded-[7px] border p-3 text-[13px] leading-snug',
            auth.sessionNotice.tone === 'danger'
              ? 'border-red-200 bg-red-50 text-red-700'
              : 'border-blue-200 bg-blue-50 text-[#1D4ED8]',
          ].join(' ')}
          role={auth.sessionNotice.tone === 'danger' ? 'alert' : 'status'}
        >
          {auth.sessionNotice.message}
        </div>
      ) : null}

      <SignInForm onSuccess={handleSuccess} />

      <div className="mt-6 border-t border-[#E7EAF0] pt-4">
        <p className="text-[12px] text-[#667085] leading-relaxed">
          Self-service password reset and account activation are disabled by
          policy. Contact your{' '}
          <strong className="font-medium text-[#172033]">Administrator</strong> or{' '}
          <button
            type="button"
            onClick={() => outletContext?.openHelpModal?.()}
            className="text-[#2563EB] hover:underline font-medium"
          >
            open an IT lockout ticket
          </button>{' '}
          for account assistance.
        </p>
      </div>
    </section>
  )
}