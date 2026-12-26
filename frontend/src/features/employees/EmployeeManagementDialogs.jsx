import { useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/useAuth.js'
import EmployeeAccountDialog from '../auth/EmployeeAccountDialog.jsx'
import { adminKeys, authKeys } from '../../shared/api/queryKeys.js'
import { useToast } from '../../shared/feedback/useToast.js'
import EmployeePermissionsDialog from './EmployeePermissionsDialog.jsx'

export default function EmployeeManagementDialogs({ employee, departments, mode, onClose }) {
  const { user, terminateSession } = useAuth()
  const queryClient = useQueryClient()
  const { showToast } = useToast()

  async function refresh() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: adminKeys.all }),
      queryClient.invalidateQueries({ queryKey: ['assets', 'directory'] }),
      ...(employee.id === user.id ? [queryClient.invalidateQueries({ queryKey: authKeys.me() })] : []),
    ])
  }

  async function onAccountUpdated(result) {
    onClose()
    showToast(mode === 'reset' ? 'Password reset. The user must choose a new password at sign-in.' : 'User information updated.')
    if (employee.id === user.id && result.sessionsRevoked) {
      await terminateSession({ notice: { tone: 'info', message: 'Your account was updated. Sign in again.' } })
      return
    }
    await refresh()
  }

  if (mode === 'permissions') {
    return <EmployeePermissionsDialog employee={employee} departments={departments} onClose={onClose} onChanged={async message => { showToast(message); await refresh() }} />
  }
  return <EmployeeAccountDialog employee={employee} departments={departments} mode={mode} onClose={onClose} onUpdated={onAccountUpdated} />
}
