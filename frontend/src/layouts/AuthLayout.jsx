import { useState } from 'react'
import {
  CheckCircle2,
  LifeBuoy,
  ShieldCheck,
  X,
} from 'lucide-react'
import { Outlet } from 'react-router-dom'
import { env } from '../shared/config/env.js'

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

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F6F8FB] text-[#172033]">
      {/* Left Panel: Full-height Company Headquarters Image */}
      <aside className="hidden lg:flex lg:w-[46%] xl:w-[44%] relative overflow-hidden flex-col justify-between p-10 xl:p-12 text-white">
        {/* Background Company Building Photograph */}
        <div className="absolute inset-0 z-0">
          <img
            src="https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&q=80&w=1400"
            alt="Deskflow Corporate Headquarters"
            className="w-full h-full object-cover"
          />
          {/* Layered cinematic vignette and dark blue enterprise gradients for legible typography */}
          <div className="absolute inset-0 bg-gradient-to-b from-[#0F172A]/90 via-[#0F172A]/45 to-[#0F172A]/90 mix-blend-multiply" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B121F] via-transparent to-[#0B121F]/80" />
        </div>

        {/* Brand Header */}
        <div className="relative z-10 flex items-center gap-3 shrink-0">
          <div className="h-10 w-10 rounded-[8px] bg-[#2563EB] flex items-center justify-center shadow-md border border-white/10">
            <ShieldCheck className="h-5 w-5 text-white" />
          </div>
          <div>
            <span className="font-semibold text-[17px] tracking-tight block leading-none text-white">
              {env.appName}
            </span>
            <span className="text-[11px] text-slate-300 font-medium tracking-wide uppercase mt-1 block">
              IT help desk and assets
            </span>
          </div>
        </div>

        {/* Bottom Hero Messaging Overlay */}
        <div className="relative z-10 mt-auto space-y-4 max-w-md">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900/80 backdrop-blur-md border border-white/10 text-[11px] font-medium text-slate-200">
            <span className="h-1.5 w-1.5 rounded-full bg-[#2563EB]" />
            Global Headquarters &bull; IT Support Operations
          </div>
          <div className="space-y-2">
            <h2 className="text-[25px] xl:text-[28px] font-bold tracking-tight leading-[1.25] text-white">
              Centralized IT support and hardware lifecycle management.
            </h2>
            <p className="text-[14px] text-slate-300 leading-relaxed">
              Empowering team operations with round-the-clock technical support, hardware lifecycle management, and incident response across all office locations.
            </p>
          </div>
        </div>

        {/* Footer Security Notice */}
        <div className="relative z-10 flex items-center justify-between text-[11px] text-slate-400 pt-6 mt-6 border-t border-white/10 shrink-0">
          <span>Authorized personnel access only</span>
          <span>Deskflow Enterprise</span>
        </div>
      </aside>

      {/* Right Authentication Workspace */}
      <main className="flex-1 flex flex-col justify-between p-6 sm:p-10">
        {/* Top Utility Bar */}
        <div className="flex items-center justify-between max-w-[440px] w-full mx-auto lg:max-w-none">
          <div className="flex items-center gap-2.5 lg:hidden">
            <div className="h-8 w-8 rounded-[7px] bg-[#2563EB] flex items-center justify-center">
              <ShieldCheck className="h-4 w-4 text-white" />
            </div>
            <div>
              <span className="font-semibold text-[15px] text-[#172033] block leading-none">
                {env.appName}
              </span>
              <span className="text-[11px] text-[#667085] block mt-0.5">
                IT help desk and assets
              </span>
            </div>
          </div>

          <div className="ml-auto">
            <button
              type="button"
              onClick={() => setIsHelpModalOpen(true)}
              className="text-[13px] font-medium text-[#667085] hover:text-[#172033] transition-colors inline-flex items-center gap-1.5"
            >
              <LifeBuoy className="h-3.5 w-3.5 text-[#2563EB]" />
              Locked out? Contact IT Support
            </button>
          </div>
        </div>

        {/* Centered Route Outlet (SignInPage / ChangePasswordPage) */}
        <div className="my-auto py-8 w-full max-w-[440px] mx-auto">
          <Outlet context={{ openHelpModal: () => setIsHelpModalOpen(true) }} />
        </div>

        {/* Bottom Footer */}
        <div className="text-center text-[12px] text-[#667085]">
          Protected enterprise session &bull; Authorized personnel only
        </div>
      </main>

      {/* Emergency IT Lockout Support Modal */}
      {isHelpModalOpen && (
        <div
          aria-labelledby="lockout-modal-title"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
        >
          <div className="w-full max-w-[420px] bg-white border border-[#E7EAF0] rounded-[9px] shadow-lg overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#E7EAF0]">
              <h2
                id="lockout-modal-title"
                className="text-[15px] font-semibold text-[#172033]"
              >
                Account Access Assistance
              </h2>
              <button
                type="button"
                onClick={closeHelpModal}
                aria-label="Close modal"
                className="text-[#667085] hover:text-[#172033] p-1 rounded-[6px]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {helpSubmitted ? (
              <div className="p-6 text-center space-y-3">
                <div className="mx-auto h-10 w-10 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <h3 className="text-[15px] font-semibold text-[#172033]">
                  IT Support Notified
                </h3>
                <p className="text-[13px] text-[#667085] leading-relaxed">
                  An urgent access request for{' '}
                  <strong className="text-[#172033]">{helpEmail}</strong> has been
                  queued for the on-duty Administrator.
                </p>
                <button
                  type="button"
                  onClick={closeHelpModal}
                  className="mt-2 w-full h-9 rounded-[7px] bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13px] font-medium transition-colors"
                >
                  Return to Sign In
                </button>
              </div>
            ) : (
              <form onSubmit={handleLockoutSubmit} className="p-5 space-y-4">
                <p className="text-[13px] text-[#667085] leading-relaxed">
                  Unable to sign in? Notify an Administrator to verify your identity
                  and issue a temporary credential reset.
                </p>

                <div>
                  <label
                    htmlFor="help-email"
                    className="block text-[13px] font-medium text-[#172033] mb-1.5"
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
                    className="w-full h-9 px-3 rounded-[7px] border border-[#E7EAF0] text-[13px] text-[#172033] placeholder:text-[#667085] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
                  />
                </div>

                <div>
                  <label
                    htmlFor="help-issue"
                    className="block text-[13px] font-medium text-[#172033] mb-1.5"
                  >
                    Access Issue
                  </label>
                  <select
                    id="help-issue"
                    value={helpIssue}
                    onChange={(e) => setHelpIssue(e.target.value)}
                    className="w-full h-9 px-3 rounded-[7px] border border-[#E7EAF0] text-[13px] text-[#172033] bg-white focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
                  >
                    <option>Account Locked / Password Expired</option>
                    <option>New Employee Account Not Activated</option>
                    <option>Role Permission / Department Mismatch</option>
                  </select>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E7EAF0]">
                  <button
                    type="button"
                    onClick={closeHelpModal}
                    className="h-9 px-3.5 rounded-[7px] border border-[#E7EAF0] text-[13px] font-medium text-[#172033] hover:bg-[#F6F8FB] transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="h-9 px-4 rounded-[7px] bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13px] font-medium transition-colors"
                  >
                    Request Admin Help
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