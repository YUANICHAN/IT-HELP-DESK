import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, KeyRound, Laptop, LogOut, ShieldCheck } from 'lucide-react'
import ChangePasswordForm from '../features/auth/ChangePasswordForm.jsx'
import SessionList from '../features/auth/SessionList.jsx'
import { useAuth } from '../features/auth/useAuth.js'
import { getRoleBasePath, normalizeRole } from '../shared/config/navigation.js'
import { useToast } from '../shared/feedback/useToast.js'
import { confirmLogout, showLogoutToast } from '../shared/utils/confirmLogout.js'
import { useNavigate } from 'react-router-dom'

export default function SecurityPage() {
  const auth = useAuth()
  const navigate = useNavigate()
  const { showToast } = useToast()
  const [signingOut, setSigningOut] = useState(false)

  const normalizedRole = normalizeRole(auth.user?.role)
  const basePath = getRoleBasePath(normalizedRole)
  const displayName = auth.user?.displayName || auth.user?.name || 'User'
  const email = auth.user?.email || 'Signed-in corporate account'
  const initials = displayName
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  async function handlePasswordChanged(identity) {
    await auth.establishSession(identity)
    showToast('Password changed. Other sessions were revoked.')
  }

  async function handleAccountChanged() {
    await auth.terminateSession({
      notice: {
        tone: 'danger',
        message: 'Your account changed during the update. Sign in and try again.',
      },
    })
  }

  async function handleLogout() {
    const confirmation = await confirmLogout({
      displayName: auth.user?.displayName,
      role: auth.user?.role,
    })
    if (!confirmation.isConfirmed) return

    setSigningOut(true)
    await auth.logout()
    showLogoutToast()
    navigate('/login', { replace: true })
  }

  return (
    <div>
      {/* 1. Page Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-lg font-semibold text-[#172033] tracking-tight">
            Account &amp; Security Settings
          </h1>
          <p className="text-xs text-[#667085] mt-0.5">
            Manage your authentication credentials, password policy compliance, and active device sessions.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <Link
            to={`${basePath}/overview`}
            className="px-3 py-1.5 text-xs font-medium bg-white border border-[#E7EAF0] rounded-[6px] text-[#172033] hover:bg-slate-50 no-underline inline-flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#667085]" />
            Back to Overview
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            disabled={signingOut}
            className="px-3 py-1.5 text-xs font-medium bg-white border border-[#E7EAF0] hover:bg-red-50 hover:text-red-700 hover:border-red-200 rounded-[6px] text-[#172033] inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
          >
            <LogOut className="w-3.5 h-3.5" />
            {signingOut ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </div>

      {/* 2. Signed-In Identity Summary Strip */}
      <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4 mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-[6px] bg-[#151F2E] text-white text-xs font-semibold flex items-center justify-center shrink-0">
            {initials || 'LF'}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-semibold text-[#172033]">{displayName}</span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] text-[11px] font-medium bg-blue-50 text-[#2563EB] border border-blue-200">
                <ShieldCheck className="w-3 h-3" />
                {normalizedRole}
              </span>
            </div>
            <p className="text-xs text-[#667085] mt-0.5">{email}</p>
          </div>
        </div>

        <div className="text-[11px] text-[#667085] sm:text-right">
          <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Session Verified
          </span>
          <div className="mt-0.5 text-[#98A2B3]">
            Password updates automatically revoke other devices
          </div>
        </div>
      </div>

      {/* 3. Two-Column Password & Sessions Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Change Password Card */}
        <section
          aria-labelledby="password-section-title"
          className="lg:col-span-5 bg-white border border-[#E7EAF0] rounded-[7px] overflow-hidden"
        >
          <div className="px-4 py-3.5 border-b border-[#E7EAF0] bg-[#F6F8FB]/60 flex items-start gap-2.5">
            <div className="w-7 h-7 rounded-[6px] bg-blue-50 border border-blue-200 text-[#2563EB] flex items-center justify-center shrink-0 mt-0.5">
              <KeyRound className="w-3.5 h-3.5" />
            </div>
            <div>
              <h2
                id="password-section-title"
                className="text-sm font-semibold text-[#172033]"
              >
                Change Password
              </h2>
              <p className="text-xs text-[#667085] mt-0.5">
                Updating your password issues a fresh session and signs out all other active browsers.
              </p>
            </div>
          </div>

          <div className="p-4 sm:p-5 [&_button:not([data-eye-toggle])]:!min-h-8 [&_button:not([data-eye-toggle])]:!px-3.5 [&_button:not([data-eye-toggle])]:!py-1.5 [&_button:not([data-eye-toggle])]:!text-xs [&_button:not([data-eye-toggle])]:!font-medium [&_button:not([data-eye-toggle])]:!rounded-[6px]">
            <ChangePasswordForm
              onAccountChanged={handleAccountChanged}
              onSuccess={handlePasswordChanged}
            />
          </div>
        </section>

        {/* Active Sessions Card */}
        <section
          aria-labelledby="sessions-section-title"
          className="lg:col-span-7 bg-white border border-[#E7EAF0] rounded-[7px] overflow-hidden"
        >
          <div className="px-4 py-3.5 border-b border-[#E7EAF0] bg-[#F6F8FB]/60 flex items-start gap-2.5">
            <div className="w-7 h-7 rounded-[6px] bg-slate-100 border border-[#E7EAF0] text-[#172033] flex items-center justify-center shrink-0 mt-0.5">
              <Laptop className="w-3.5 h-3.5" />
            </div>
            <div>
              <h2
                id="sessions-section-title"
                className="text-sm font-semibold text-[#172033]"
              >
                Active Sessions
              </h2>
              <p className="text-xs text-[#667085] mt-0.5">
                Devices currently authenticated with your Lawflow account. Revoke any unrecognized session immediately.
              </p>
            </div>
          </div>

          <div className="p-4 sm:p-5 [&_button]:!min-h-8 [&_button]:!px-3 [&_button]:!py-1.5 [&_button]:!text-xs [&_button]:!font-medium [&_button]:!rounded-[6px]">
            <SessionList />
          </div>
        </section>
      </div>
    </div>
  )
}