import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { createAccessGrant, revokeAccessGrant } from '../../shared/api/operationsApi.js'
import Button from '../../shared/components/Button.jsx'
import Dialog from '../../shared/components/Dialog.jsx'
import Select from '../../shared/components/Select.jsx'
import FormError from '../../shared/feedback/FormError.jsx'
import { activeGrants } from './employeeUtils.js'

const CAPABILITIES = ['support', 'ticket_triage', 'department_supervise', 'asset_manage']

export default function EmployeePermissionsDialog({ employee, departments, onClose, onChanged }) {
  const [capability, setCapability] = useState('support')
  const [departmentId, setDepartmentId] = useState(employee.departmentId || '')
  const create = useMutation({
    mutationFn: createAccessGrant,
    onSuccess: () => onChanged('Capability access grant added.'),
  })
  const revoke = useMutation({
    mutationFn: revokeAccessGrant,
    onSuccess: () => onChanged('Capability access revoked.'),
  })
  const pending = create.isPending || revoke.isPending
  const grants = activeGrants(employee)
  const departmentRequired = ['support', 'department_supervise'].includes(capability)
  const canGrant = ['TECHNICIAN', 'ADMINISTRATOR'].includes(employee.role) && employee.status === 'ACTIVE'

  function submit(event) {
    event.preventDefault()
    create.reset()
    revoke.reset()
    create.mutate({ userId: employee.id, capability, departmentId: departmentId || null })
  }

  return (
    <Dialog open title="Manage permissions" description={employee.displayName} onClose={onClose} isDismissable={!pending}
      footer={<Button disabled={pending} onClick={onClose} variant="secondary">Done</Button>}>
      <div className="space-y-5">
        <FormError message={create.error?.message || revoke.error?.message} />
        <section aria-label="Active permissions">
          <h3 className="mb-3 text-xs font-semibold text-zinc-950">Active capability grants</h3>
          {grants.length ? (
            <ul className="divide-y divide-zinc-100 rounded-lg border border-zinc-200">
              {grants.map(grant => (
                <li key={grant.id} className="flex items-center justify-between gap-3 p-3">
                  <div className="min-w-0">
                    <p className="break-words font-mono text-xs text-zinc-950">{grant.capability}</p>
                    <p className="mt-1 text-[11px] text-zinc-500">{grant.scope?.department?.name || departments.find(department => department.id === (grant.scope?.department?.id || grant.departmentId))?.name || 'Organization-wide'}</p>
                  </div>
                  <Button disabled={pending} onClick={() => { create.reset(); revoke.mutate(grant.id) }} variant="destructive" aria-label={`Revoke ${grant.capability}`}>Revoke</Button>
                </li>
              ))}
            </ul>
          ) : <p className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-500">No capability grants assigned.</p>}
        </section>
        {canGrant ? (
          <form onSubmit={submit} className="space-y-4 border-t border-zinc-200 pt-4">
            <h3 className="text-xs font-semibold text-zinc-950">Grant a capability</h3>
            <fieldset disabled={pending} className="grid gap-4 sm:grid-cols-2">
              <Select label="Capability" value={capability} onChange={event => setCapability(event.target.value)} options={CAPABILITIES.map(value => ({ value, label: value.replaceAll('_', ' ') }))} />
              <Select label="Department scope" value={departmentId} onChange={event => setDepartmentId(event.target.value)} required={departmentRequired}>
                <option value="">{departmentRequired ? 'Select a department' : 'Organization-wide'}</option>
                {departments.map(department => <option key={department.id} value={department.id}>{department.name}</option>)}
              </Select>
            </fieldset>
            <div className="flex justify-end"><Button disabled={revoke.isPending || (departmentRequired && !departmentId)} pending={create.isPending} pendingLabel="Granting…" type="submit">Grant capability</Button></div>
          </form>
        ) : <p className="text-xs text-zinc-500">Additional capabilities require an active technician or administrator account.</p>}
      </div>
    </Dialog>
  )
}
