import { Navigate, useLocation, useNavigate, useOutletContext } from 'react-router-dom'
import SignInForm from '../features/auth/SignInForm.jsx'
import { safeReturnPath } from '../features/auth/returnPath.js'
import { useAuth } from '../features/auth/useAuth.js'
import { env } from '../shared/config/env.js'
import '../styles/sign-in.css'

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
    <div className="deskcore-sign-in">
      {/* Image source: Erik Mclean, https://unsplash.com/photos/24ZOFLNY4hA */}
      <img
        alt=""
        className="sign-in-background"
        decoding="async"
        fetchPriority="high"
        height="1067"
        src={`${import.meta.env.BASE_URL}law-office-building.jpg`}
        width="1600"
      />

      <section aria-labelledby="sign-in-title" className="sign-in-card">
        <header className="sign-in-heading">
          <div className="sign-in-logo">
            <img
              alt="LAWFLAW"
              height="1024"
              src={`${import.meta.env.BASE_URL}lawflaw-logo.webp`}
              width="1024"
            />
          </div>
          <h1 aria-label={`Sign in to ${env.appName || 'LAWFLAW'}`} id="sign-in-title">
            Sign in
          </h1>
        </header>

        {auth.sessionNotice ? (
          <div
            className="sign-in-notice"
            role={auth.sessionNotice.tone === 'danger' ? 'alert' : 'status'}
          >
            {auth.sessionNotice.message}
          </div>
        ) : null}

        <SignInForm onSuccess={handleSuccess} />

        <button
          className="sign-in-help"
          onClick={() => outletContext?.openHelpModal?.()}
          type="button"
        >
          Forgot password?
        </button>
      </section>
    </div>
  )
}
