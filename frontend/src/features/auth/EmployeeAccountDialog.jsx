import { useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { resetEmployeePassword, updateEmployee } from '../../shared/api/operationsApi.js'
import Button from '../../shared/components/Button.jsx'
import Dialog from '../../shared/components/Dialog.jsx'
import Input from '../../shared/components/Input.jsx'
import Select from '../../shared/components/Select.jsx'
import FormError from '../../shared/feedback/FormError.jsx'
import { newPasswordValidationMessage } from './schemas.js'

export default function EmployeeAccountDialog({ employee, departments, mode, onClose, onUpdated }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const formRef = useRef(null)
  const isReset = mode === 'reset'
  const { register, handleSubmit, getValues, reset, formState: { errors } } = useForm({
    defaultValues: isReset
      ? { temporaryPassword: '', confirmPassword: '', administratorPassword: '' }
      : {
          displayName: employee.displayName,
          email: employee.email,
          departmentId: employee.departmentId || '',
          employeeNumber: employee.employeeNumber || '',
          phone: employee.phone || '',
        },
  })

  async function submit(values) {
    if (pending) return
    setError('')
    setPending(true)
    try {
      // Keep passwords out of the shared mutation cache.
      const result = isReset
        ? await resetEmployeePassword(employee.id, {
            temporaryPassword: values.temporaryPassword,
            administratorPassword: values.administratorPassword,
          })
        : await updateEmployee(employee.id, {
            displayName: values.displayName.trim(),
            email: values.email.trim().toLowerCase(),
            departmentId: values.departmentId,
            employeeNumber: values.employeeNumber.trim(),
            phone: values.phone.trim(),
          })
      reset()
      await onUpdated(result)
    } catch (failure) {
      setError(failure.message || 'Unable to update this account. Try again.')
      if (isReset) reset({ ...getValues(), administratorPassword: '' })
    } finally {
      setPending(false)
    }
  }

  return (
    <Dialog
      open
      title={isReset ? 'Reset password' : 'Edit user'}
      description={`${employee.displayName} · ${employee.email}`}
      isDismissable={!pending}
      onClose={onClose}
      footer={(
        <>
          <Button disabled={pending} onClick={onClose} variant="secondary">Cancel</Button>
          <Button
            onClick={() => formRef.current?.requestSubmit()}
            pending={pending}
            pendingLabel={isReset ? 'Resetting password…' : 'Saving…'}
            type="button"
          >
            {isReset ? 'Reset password' : 'Save changes'}
          </Button>
        </>
      )}
    >
      <form ref={formRef} onSubmit={handleSubmit(submit)} noValidate>
        <fieldset className="grid gap-4" disabled={pending}>
          {isReset ? (
            <>
              <p className="rounded-lg border border-border bg-surface-subtle p-3 text-xs text-text-secondary">
                Existing sessions will be signed out. Share the temporary password with the user;
                they must choose a new password at their next sign-in.
              </p>
              <Input
                label="Temporary password"
                type="password"
                autoComplete="new-password"
                maxLength={1024}
                required
                helpText="Use 12–128 characters."
                error={errors.temporaryPassword?.message}
                {...register('temporaryPassword', { validate: newPasswordValidationMessage })}
              />
              <Input
                label="Confirm temporary password"
                type="password"
                autoComplete="new-password"
                maxLength={1024}
                required
                error={errors.confirmPassword?.message}
                {...register('confirmPassword', {
                  required: 'Confirm the temporary password.',
                  validate: value => value === getValues('temporaryPassword') || 'Passwords do not match.',
                })}
              />
              <Input
                label="Your administrator password"
                type="password"
                autoComplete="current-password"
                maxLength={1024}
                required
                helpText="Confirm your password to authorize this reset."
                error={errors.administratorPassword?.message}
                {...register('administratorPassword', { required: 'Enter your administrator password.' })}
              />
            </>
          ) : (
            <>
              <Input
                label="Full name"
                maxLength={150}
                required
                error={errors.displayName?.message}
                {...register('displayName', {
                  validate: value => value.trim().length >= 2 || 'Enter at least 2 characters.',
                })}
              />
              <Input
                label="Email address"
                type="email"
                inputMode="email"
                maxLength={320}
                required
                error={errors.email?.message}
                {...register('email', {
                  required: 'Enter an email address.',
                  validate: value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(value.trim()) || 'Enter a valid email address.',
                })}
              />
              <Select
                label="Department"
                placeholder="Select a department"
                required
                options={departments.map(department => ({ value: department.id, label: department.name }))}
                error={errors.departmentId?.message}
                {...register('departmentId', { required: 'Select a department.' })}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label="Employee number" maxLength={64} {...register('employeeNumber')} />
                <Input label="Phone" type="tel" maxLength={32} {...register('phone')} />
              </div>
              <p className="text-xs text-text-muted">
                Changing the email or department signs out this user’s existing sessions.
              </p>
            </>
          )}
          <FormError message={error} />
          <button className="sr-only" tabIndex={-1} type="submit">Submit account changes</button>
        </fieldset>
      </form>
    </Dialog>
  )
}
