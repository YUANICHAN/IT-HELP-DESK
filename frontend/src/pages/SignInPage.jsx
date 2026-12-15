import { Navigate, useLocation, useNavigate, useOutletContext } from 'react-router-dom'
import { Building2 } from 'lucide-react'
import SignInForm from '../features/auth/SignInForm.jsx'
import { safeReturnPath } from '../features/auth/returnPath.js'
import { useAuth } from '../features/auth/useAuth.js'
import { env } from '../shared/config/env.js'

// Scope the shared auth shell to this route without changing AuthLayout or its handlers.
const signInSurfaceStyles = `
  .auth-shell:has(.deskcore-sign-in) {
    --auth-ink: #09090b;
    --auth-muted: #71717a;
    --auth-accent: #18181b;
    display: block;
    padding: 0;
    background: #fafafa;
    color: #09090b;
  }
  .auth-shell:has(.deskcore-sign-in) .auth-story,
  .auth-shell:has(.deskcore-sign-in) .auth-main-header,
  .auth-shell:has(.deskcore-sign-in) .auth-main-footer {
    display: none;
  }
  .auth-shell:has(.deskcore-sign-in) .auth-main {
    min-height: 100svh;
    padding: 0;
  }
  .auth-shell:has(.deskcore-sign-in) .auth-outlet {
    max-width: none;
    margin: 0;
    padding: 0;
  }
  .deskcore-sign-in :focus-visible {
    outline: 2px solid #18181b;
    outline-offset: 2px;
  }
  .deskcore-sign-in-form div:has(> label) {
    display: block;
  }
  .deskcore-sign-in-form label {
    display: block;
    margin-bottom: 4px;
    color: #3f3f46;
    font-size: 12px;
    font-weight: 500;
    line-height: 16px;
  }
  .deskcore-sign-in-form label > [aria-hidden] {
    display: none;
  }
  .deskcore-sign-in-form input {
    display: block;
    width: 100%;
    min-height: 36px;
    padding: 8px 12px;
    border: 1px solid #e4e4e7;
    border-radius: 8px;
    background: #fff;
    color: #09090b;
    font-size: 12px;
    line-height: 16px;
    box-shadow: none;
  }
  .deskcore-sign-in-form input::placeholder {
    color: #a1a1aa;
  }
  .deskcore-sign-in-form input:focus {
    border-color: #18181b;
    outline: none;
    box-shadow: none;
  }
  .deskcore-sign-in-form input[aria-invalid='true'] {
    border-color: #e11d48;
  }
  .deskcore-sign-in-form input[name='password'] {
    padding-right: 44px;
  }
  .deskcore-sign-in-form [role='alert'] {
    margin-top: 6px;
    color: #be123c;
    font-size: 12px;
    font-weight: 400;
    line-height: 18px;
  }
  .deskcore-sign-in-form > [role='alert'] {
    margin-top: 0;
    padding: 8px 12px;
    border: 1px solid #fecdd3;
    border-radius: 8px;
    background: #fff1f2;
  }
  .deskcore-sign-in-form button[type='submit'] {
    width: 100%;
    min-height: 36px;
    padding: 8px 12px;
    border: 1px solid #18181b;
    border-radius: 8px;
    background: #18181b;
    color: #fff;
    font-size: 12px;
    font-weight: 500;
    line-height: 16px;
    box-shadow: none;
  }
  .deskcore-sign-in-form button[type='submit']:enabled:hover {
    border-color: #27272a;
    background: #27272a;
  }
  .auth-shell:has(.deskcore-sign-in) .auth-help-dialog {
    border-color: #e4e4e7;
    border-radius: 12px;
    box-shadow: none;
  }
  .auth-shell:has(.deskcore-sign-in) .auth-help-dialog::backdrop {
    background: #18181b59;
    backdrop-filter: none;
  }
  .auth-shell:has(.deskcore-sign-in) .auth-section-icon,
  .auth-shell:has(.deskcore-sign-in) .auth-dialog-note {
    border-color: #e4e4e7;
    background: #fafafa;
    color: #3f3f46;
  }
  .auth-shell:has(.deskcore-sign-in) .auth-dialog-done {
    background: #18181b;
  }
  .auth-shell:has(.deskcore-sign-in) .auth-dialog-done:hover {
    background: #27272a;
  }
`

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
    <div className="deskcore-sign-in grid min-h-svh bg-[#FAFAFA] text-zinc-950 antialiased lg:grid-cols-2">
      <style>{signInSurfaceStyles}</style>
      <figure className="relative m-4 mr-0 hidden min-h-[calc(100svh-2rem)] overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-200 lg:block">
        <img
          alt="Photograph of a law-office building exterior with arched windows and law offices signage"
          className="absolute inset-0 h-full w-full object-cover object-[45%_center] grayscale"
          decoding="async"
          fetchPriority="high"
          height="1067"
          src={`${import.meta.env.BASE_URL}law-office-building.jpg`}
          width="1600"
        />
        {/* Image source: Erik Mclean, https://unsplash.com/photos/24ZOFLNY4hA */}
        <figcaption className="absolute right-6 bottom-6 left-6 rounded-xl border border-white/15 bg-zinc-950/90 p-6 text-white xl:p-8">
          <p className="text-[11px] font-medium tracking-[0.18em] text-zinc-300">
            LAWFLAW
          </p>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white xl:text-3xl">
            Integrity in every detail.
          </h2>
          <p className="mt-3 max-w-sm text-xs leading-relaxed text-zinc-300 xl:text-sm">
            A thoughtful approach to legal work, guided by discretion, clarity,
            and a commitment to the people we serve.
          </p>
        </figcaption>
      </figure>

      <div className="flex min-h-svh min-w-0 items-center justify-center px-6 py-10 sm:px-10 lg:px-12">
        <div className="w-full max-w-md space-y-6">
          <div className="relative mx-auto h-24 w-28 overflow-hidden rounded-xl border border-zinc-200 bg-white">
            <img
              alt="LAWFLAW"
              className="absolute top-1/2 left-1/2 h-56 w-56 max-w-none -translate-x-1/2 -translate-y-1/2 contrast-[1.12]"
              height="1024"
              src={`${import.meta.env.BASE_URL}lawflaw-logo.webp`}
              width="1024"
            />
          </div>

          <section
            aria-labelledby="sign-in-title"
            className="space-y-6 rounded-xl border border-zinc-200 bg-white p-6 sm:p-8"
          >
            <header className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-zinc-900 text-white">
                <Building2 size={18} strokeWidth={1.75} aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base font-semibold tracking-tight text-zinc-950" id="sign-in-title">
                  Sign in to {brandTitle}
                </h1>
                <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                  Enterprise IT Help Desk &amp; CMDB Governance
                </p>
              </div>
            </header>

            {auth.sessionNotice ? (
              <div
                className={[
                  'rounded-lg border px-3 py-2 text-xs',
                  auth.sessionNotice.tone === 'danger'
                    ? 'border-rose-200 bg-rose-50 text-rose-700'
                    : 'border-zinc-200 bg-zinc-50 text-zinc-700',
                ].join(' ')}
                role={auth.sessionNotice.tone === 'danger' ? 'alert' : 'status'}
              >
                {auth.sessionNotice.message}
              </div>
            ) : null}

            <SignInForm onSuccess={handleSuccess} />

            <div className="border-t border-zinc-200 pt-4 text-[11px] leading-relaxed text-zinc-500">
              <p>
                Accounts are managed by your administrator.{' '}
                <button
                  className="cursor-pointer rounded-sm text-zinc-900 underline underline-offset-2 hover:text-zinc-600"
                  onClick={() => outletContext?.openHelpModal?.()}
                  type="button"
                >
                  Get access assistance
                </button>
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
