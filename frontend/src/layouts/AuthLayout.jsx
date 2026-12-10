import { useState } from 'react'
import { CheckCircle2, X } from 'lucide-react'
import { Outlet } from 'react-router-dom'
import { env } from '../shared/config/env.js'

function LawflawMark({ className = 'h-6 w-6' }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Top peak & crossbar */}
      <path d="M18 4L16.5 6.5H19.5L18 4Z" fill="currentColor" />
      <path
        d="M18 6.5V15.5M9 10.5H27"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Diagonal flaw slash */}
      <path
        d="M14.5 19L21.5 13.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Lower pillar & pedestal */}
      <path
        d="M18 17.5V29M13.5 29H22.5M11.5 31.5H24.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Left scale pan */}
      <path
        d="M9 10.5L5.5 20.5H12.5L9 10.5Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M5.5 20.5C5.5 22.3 7.1 23.5 9 23.5C10.9 23.5 12.5 22.3 12.5 20.5"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      {/* Right scale pan */}
      <path
        d="M27 10.5L23.5 20.5H30.5L27 10.5Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M23.5 20.5C23.5 22.3 25.1 23.5 27 23.5C28.9 23.5 30.5 22.3 30.5 20.5"
        stroke="currentColor"
        strokeWidth="1.8"
      />
    </svg>
  )
}

export default function AuthLayout() {
  const [isHelpModalOpen, setIsHelpModalOpen] = useState(false)
  const [helpEmail, setHelpEmail] = useState('')
  const [helpIssue, setHelpIssue] = useState('Account Locked / Password Expired')
  const [helpSubmitted, setHelpSubmitted] = useState(false)

  function handleLockoutSubmit(e) {
    e.preventDefault()
    if (!helpEmail.trim()) return
    setHelpSubmitted(true)
  }

  function closeHelpModal() {
    setIsHelpModalOpen(false)
    setHelpSubmitted(false)
    setHelpEmail('')
  }

  const brandTitle = env.appName || 'LAWFLAW'

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F7F8FA] text-[#111827] antialiased selection:bg-[#111827] selection:text-white">
      {/* Left Panel: Minimalist Architectural Photography + Brand Overlay */}
      <aside className="hidden lg:flex lg:w-[45%] xl:w-[43%] relative overflow-hidden flex-col justify-between p-12 xl:p-14 text-white bg-[#0B0F17]">
        {/* Background Architectural Photograph (desaturated for monochrome minimalism) */}
        <div className="absolute inset-0 z-0">
          <img
            src="https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&q=80&w=1400"
            alt="Lawflaw Headquarters Architecture"
            className="w-full h-full object-cover grayscale contrast-110 opacity-45"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#0B0F17]/90 via-[#111827]/65 to-[#0B0F17]/95" />
        </div>

        {/* Brand Header */}
        <div className="relative z-10 flex items-center gap-3.5 shrink-0">
          <div className="h-10 w-10 rounded-[8px] bg-white/10 backdrop-blur-md border border-white/15 flex items-center justify-center text-white">
            <LawflawMark className="h-6 w-6" />
          </div>
          <div>
            <span className="font-semibold text-[16px] tracking-[0.18em] uppercase block leading-none text-white">
              {brandTitle}
            </span>
            <span className="text-[11px] text-slate-300 tracking-[0.08em] uppercase mt-1.5 block">
              Legal &amp; Compliance Operations
            </span>
          </div>
        </div>

        {/* Bottom Hero Messaging Overlay */}
        <div className="relative z-10 mt-auto space-y-5 max-w-md">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-[11px] font-medium tracking-wide text-slate-200">
            <span className="h-1.5 w-1.5 rounded-full bg-white" />
            Case Integrity &amp; Audit Workspace
          </div>

          <div className="space-y-2.5">
            <h1 className="text-[26px] xl:text-[30px] font-semibold tracking-tight leading-[1.22] text-white">
              Precision oversight for legal workflows and compliance records.
            </h1>
            <p className="text-[14px] text-slate-300 leading-relaxed">
              Structured case tracking, policy anomaly detection, and verified access control across all operations.
            </p>
          </div>
        </div>

        {/* Footer Security Notice */}
        <div className="relative z-10 flex items-center justify-between text-[11px] tracking-wide text-slate-400 pt-6 mt-8 border-t border-white/15 shrink-0">
          <span>Authorized personnel only</span>
          <span className="uppercase tracking-[0.14em] font-medium text-slate-200">
            {brandTitle}
          </span>
        </div>
      </aside>

      {/* Right Authentication Workspace */}
      <main className="flex-1 flex flex-col justify-between p-6 sm:p-10">
        {/* Mobile Brand Header */}
        <div className="flex items-center justify-between max-w-[420px] w-full mx-auto lg:hidden">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-[8px] border border-[#111827]/15 bg-white flex items-center justify-center text-[#111827]">
              <LawflawMark className="h-5 w-5" />
            </div>
            <div>
              <span className="font-semibold text-[14px] tracking-[0.16em] uppercase text-[#111827] block leading-none">
                {brandTitle}
              </span>
              <span className="text-[11px] text-[#64748B] block mt-1">
                Legal &amp; Compliance
              </span>
            </div>
          </div>
        </div>

        {/* Centered Route Outlet (SignInPage / ChangePasswordPage) */}
        <div className="my-auto py-8 w-full max-w-[420px] mx-auto">
          <Outlet context={{ openHelpModal: () => setIsHelpModalOpen(true) }} />
        </div>
      </main>

      {/* Minimalist Account Access Assistance Modal */}
      {isHelpModalOpen && (
        <div
          aria-labelledby="lockout-modal-title"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/45 backdrop-blur-[2px] p-4"
          role="dialog"
        >
          <div className="w-full max-w-[410px] bg-white border border-[#E2E6ED] rounded-[10px] shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E6ED]">
              <h2
                id="lockout-modal-title"
                className="text-[14px] font-semibold tracking-tight text-[#111827]"
              >
                Account Access Assistance
              </h2>
              <button
                type="button"
                onClick={closeHelpModal}
                aria-label="Close modal"
                className="text-[#64748B] hover:text-[#111827] p-1 rounded-[6px] transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {helpSubmitted ? (
              <div className="p-6 text-center space-y-3">
                <div className="mx-auto h-10 w-10 rounded-full bg-[#F7F8FA] border border-[#E2E6ED] flex items-center justify-center text-[#111827]">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <h3 className="text-[15px] font-semibold text-[#111827]">
                  Administrator Notified
                </h3>
                <p className="text-[13px] text-[#64748B] leading-relaxed">
                  An access verification request for{' '}
                  <strong className="font-medium text-[#111827]">{helpEmail}</strong>{' '}
                  has been queued for review.
                </p>
                <button
                  type="button"
                  onClick={closeHelpModal}
                  className="mt-2 w-full h-9 rounded-[7px] bg-[#111827] hover:bg-[#1E293B] text-white text-[13px] font-medium transition-colors"
                >
                  Return to Sign In
                </button>
              </div>
            ) : (
              <form onSubmit={handleLockoutSubmit} className="p-5 space-y-4">
                <p className="text-[13px] text-[#64748B] leading-relaxed">
                  Unable to sign in? Notify an Administrator to verify your credentials
                  and issue a temporary reset.
                </p>

                <div>
                  <label
                    htmlFor="help-email"
                    className="block text-[12px] font-medium text-[#111827] mb-1.5"
                  >
                    Work Email
                  </label>
                  <input
                    id="help-email"
                    type="email"
                    required
                    value={helpEmail}
                    onChange={(e) => setHelpEmail(e.target.value)}
                    placeholder="name@organization.com"
                    className="w-full h-9 px-3 rounded-[7px] border border-[#E2E6ED] bg-[#F7F8FA]/50 text-[13px] text-[#111827] placeholder:text-[#94A3B8] focus:bg-white focus:outline-none focus:border-[#111827] focus:ring-2 focus:ring-[#111827]/10 transition-all"
                  />
                </div>

                <div>
                  <label
                    htmlFor="help-issue"
                    className="block text-[12px] font-medium text-[#111827] mb-1.5"
                  >
                    Access Issue
                  </label>
                  <select
                    id="help-issue"
                    value={helpIssue}
                    onChange={(e) => setHelpIssue(e.target.value)}
                    className="w-full h-9 px-3 rounded-[7px] border border-[#E2E6ED] bg-[#F7F8FA]/50 text-[13px] text-[#111827] focus:bg-white focus:outline-none focus:border-[#111827] focus:ring-2 focus:ring-[#111827]/10 transition-all"
                  >
                    <option>Account Locked / Password Expired</option>
                    <option>New Member Account Not Activated</option>
                    <option>Role Permission / Clearance Mismatch</option>
                  </select>
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E2E6ED]">
                  <button
                    type="button"
                    onClick={closeHelpModal}
                    className="h-9 px-3.5 rounded-[7px] border border-[#E2E6ED] text-[13px] font-medium text-[#475569] hover:text-[#111827] hover:bg-[#F7F8FA] transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="h-9 px-4 rounded-[7px] bg-[#111827] hover:bg-[#1E293B] text-white text-[13px] font-medium transition-colors"
                  >
                    Request Access
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  )
}