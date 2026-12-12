import { beforeEach, describe, expect, it, vi } from 'vitest'

const { fire } = vi.hoisted(() => ({ fire: vi.fn() }))

vi.mock('sweetalert2', () => ({
  default: { fire },
}))

import { confirmLogout, showLogoutToast } from './confirmLogout.js'

describe('logout dialogs', () => {
  beforeEach(() => {
    fire.mockReset()
  })

  it('escapes identity values and uses the Lawflow confirmation design', () => {
    confirmLogout({
      displayName: '<img src=x onerror=alert(1)> & "User"',
      role: '<ADMIN>',
    })

    const options = fire.mock.calls[0][0]
    expect(options).toMatchObject({
      width: 440,
      backdrop: 'rgba(15, 23, 42, 0.45)',
      buttonsStyling: false,
      confirmButtonText: 'Sign Out',
      cancelButtonText: 'Cancel',
    })
    expect(options.title).toBe('Lawflow • Session Control')
    expect(options.html).toContain('Sign out of workspace?')
    expect(options.html).toContain('&lt;img src=x onerror=alert(1)&gt; &amp; &quot;User&quot;')
    expect(options.html).toContain('&lt;ADMIN&gt;')
    expect(options.html).not.toContain('<img src=x')
    expect(options.customClass.popup).toContain('!rounded-xl')
    expect(options.customClass.confirmButton).toContain('bg-blue-600')
    expect(options.customClass.cancelButton).toContain('border-slate-200')
  })

  it('shows the signed-out toast at the top end for two seconds', () => {
    showLogoutToast()

    expect(fire).toHaveBeenCalledWith(expect.objectContaining({
      toast: true,
      position: 'top-end',
      timer: 2000,
      showConfirmButton: false,
      title: 'Signed out',
      icon: 'success',
      iconColor: '#059669',
    }))
  })
})
