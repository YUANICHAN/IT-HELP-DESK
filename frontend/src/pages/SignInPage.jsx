import { Navigate, useLocation, useNavigate, useOutletContext } from 'react-router-dom'
import SignInForm from '../features/auth/SignInForm.jsx'
import { safeReturnPath } from '../features/auth/returnPath.js'
import { useAuth } from '../features/auth/useAuth.js'
import { env } from '../shared/config/env.js'
import { Eye, EyeOff } from 'lucide-react'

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

  const brandTitle = env.appName || 'LAWFLAW'

  return (
    <section
      aria-labelledby="sign-in-title"
      className="bg-white border border-[#E2E6ED] rounded-[10px] p-7 sm:p-9 shadow-[0_1px_2px_rgba(17,24,39,0.03)]"
    >
      <div className="mb-6 grid gap-1.5">
        <p className="text-[11px] font-semibold tracking-[0.12em] text-[#475569] uppercase">
          Secure Access
        </p>
        <h1
          className="text-[22px] font-semibold tracking-tight text-[#111827]"
          id="sign-in-title"
        >
          Sign in to {brandTitle}
        </h1>
        <p className="text-[13.5px] text-[#64748B]">
          Enter your authorized credentials to continue.
        </p>
      </div>

      {auth.sessionNotice ? (
        <div
          className={[
            'mb-5 rounded-[7px] border p-3 text-[13px] leading-snug',
            auth.sessionNotice.tone === 'danger'
              ? 'border-red-200 bg-red-50/80 text-red-700'
              : 'border-[#E2E6ED] bg-[#F7F8FA] text-[#111827]',
          ].join(' ')}
          role={auth.sessionNotice.tone === 'danger' ? 'alert' : 'status'}
        >
          {auth.sessionNotice.message}
        </div>
      ) : null}

      <SignInForm onSuccess={handleSuccess} />

      <div className="mt-6 border-t border-[#E2E6ED] pt-4">
        <p className="text-[12px] text-[#64748B] leading-relaxed">
          Self-service password reset and account activation are disabled by
          policy. Contact your{' '}
          <strong className="font-medium text-[#111827]">Administrator</strong> or{' '}
          <button
            type="button"
            onClick={() => outletContext?.openHelpModal?.()}
            className="text-[#111827] underline underline-offset-2 decoration-[#94A3B8] hover:decoration-[#111827] font-medium transition-colors"
          >
            request access assistance
          </button>{' '}
          to verify your account.
        </p>
      </div>
    </section>
  )
}