import Swal from 'sweetalert2'
import 'sweetalert2/dist/sweetalert2.min.css'

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/gu, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character])
}

export async function confirmLogout({ displayName, role } = {}) {
  const safeDisplayName = escapeHtml(displayName || 'Signed-in user')
  const safeRole = escapeHtml(role || 'User')

  const result = await Swal.fire({
    width: 440,
    backdrop: 'rgba(15, 23, 42, 0.45)',
    buttonsStyling: false,
    showCancelButton: true,
    reverseButtons: true,
    focusCancel: true,
    title: 'Lawflow • Session Control',
    html: `
      <div class="mt-2 text-center">
        <h2 class="text-lg font-semibold text-slate-900">Sign out of workspace?</h2>
        <div class="mt-3 flex items-center justify-center gap-2 text-sm text-slate-600">
          <span>${safeDisplayName}</span>
          <span class="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">${safeRole}</span>
        </div>
      </div>
    `,
    iconHtml: `
      <span class="grid h-12 w-12 place-items-center rounded-full bg-[#0F172A] text-white">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="h-5 w-5">
          <path stroke-linecap="round" stroke-linejoin="round" d="M10 17l5-5-5-5M15 12H3m9-8h5a2 2 0 012 2v12a2 2 0 01-2 2h-5"/>
        </svg>
      </span>
    `,
    customClass: {
      popup: '!rounded-xl !border !border-slate-200 !bg-white !p-6 !shadow-xl',
      title: '!pt-2 !text-[10px] !font-bold !uppercase !tracking-[0.14em] !text-slate-500',
      htmlContainer: '!mt-1 !text-sm !text-slate-600',
      icon: '!mt-0 !mb-1 !border-0',
      actions: '!mt-6 !w-full !gap-2',
      confirmButton: '!rounded-lg !bg-red-600 !px-4 !py-2.5 !text-sm !font-semibold !text-white hover:!bg-red-700',
      cancelButton: '!rounded-lg !border !border-slate-200 !bg-white !px-4 !py-2.5 !text-sm !font-semibold !text-slate-700 hover:!bg-slate-50',
    },
    confirmButtonText: 'Sign Out',
    cancelButtonText: 'Cancel',
  })

  return Boolean(result?.isConfirmed)
}

export function showLogoutToast() {
  return Swal.fire({
    toast: true,
    position: 'top-end',
    timer: 2000,
    timerProgressBar: true,
    showConfirmButton: false,
    background: '#FFFFFF',
    icon: 'success',
    iconColor: '#059669',
    title: 'Signed out',
    customClass: {
      popup: '!rounded-xl !border !border-slate-200 !bg-white !shadow-lg',
      title: '!text-sm !font-semibold !text-slate-800',
      timerProgressBar: '!bg-emerald-500',
    },
  })
}