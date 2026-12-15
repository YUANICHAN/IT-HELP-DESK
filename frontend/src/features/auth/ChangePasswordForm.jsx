import { forwardRef, useId, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { Eye, EyeOff } from 'lucide-react'
import Button from '../../shared/components/Button.jsx'
import FormError from '../../shared/feedback/FormError.jsx'
import { changePasswordMutationOptions } from './mutations.js'
import { newPasswordValidationMessage, PASSWORD_POLICY } from './schemas.js'

function currentPasswordMessage(value) {
  if (!value) return 'Enter your current password.'
  if (new TextEncoder().encode(value).byteLength > PASSWORD_POLICY.maximumBytes) {
    return 'The current password is too long.'
  }
  return true
}

function passwordError(error) {
  if (error?.code === 'PASSWORD_REUSE_NOT_ALLOWED') {
    return 'Choose a password that differs from your current password.'
  }
  if (error?.code === 'PASSWORD_POLICY_VIOLATION') return error.message
  return error?.message || 'The password could not be changed.'
}

const PasswordField = forwardRef(function PasswordField(
  { error, helpText, label, required, ...props },
  ref,
) {
  const [visible, setVisible] = useState(false)
  const id = useId()
  const helpId = helpText ? `${id}-help` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [helpId, errorId].filter(Boolean).join(' ') || undefined

  return (
    <div className="space-y-1">
      <label
        htmlFor={id}
        className="block text-xs font-semibold text-zinc-950"
      >
        {label}
        {required ? <span className="ml-0.5 text-rose-600">*</span> : null}
      </label>

      <div className="relative">
        <input
          ref={ref}
          id={id}
          type={visible ? 'text' : 'password'}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy}
          required={required}
          className={[
            'w-full h-9 pl-3 pr-9 text-xs bg-white border rounded-lg text-zinc-950',
            'placeholder:text-zinc-400 focus:outline-none transition-colors',
            error
              ? 'border-rose-500 focus:border-rose-600'
              : 'border-zinc-200 focus:border-zinc-900',
          ].join(' ')}
          {...props}
        />

        <button
          type="button"
          data-eye-toggle
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          title={visible ? 'Hide password' : 'Show password'}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-500 hover:text-zinc-950 rounded-lg focus:outline-none"
        >
          {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>

      {helpText ? (
        <p id={helpId} className="text-[11px] text-zinc-500">
          {helpText}
        </p>
      ) : null}

      {error ? (
        <p id={errorId} role="alert" className="text-[11px] font-medium text-rose-600">
          {error}
        </p>
      ) : null}
    </div>
  )
})

export default function ChangePasswordForm({
  onAccountChanged,
  onSuccess,
  submitLabel = 'Change password',
}) {
  const {
    clearErrors,
    formState: { errors },
    getValues,
    handleSubmit,
    register,
    reset,
    setError,
  } = useForm({
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  })
  const mutation = useMutation(
    changePasswordMutationOptions({
      onError: (error) => {
        if (error?.code === 'CURRENT_PASSWORD_INCORRECT') {
          setError('currentPassword', {
            type: 'server',
            message: 'Current password is incorrect.',
          })
        }
        if (error?.code === 'ACCOUNT_CHANGED') onAccountChanged?.(error)
      },
      onSuccess: async (identity) => {
        reset()
        await onSuccess?.(identity)
      },
    }),
  )

  function submit(values) {
    clearErrors()
    mutation.reset()
    mutation.mutate({
      currentPassword: values.currentPassword,
      newPassword: values.newPassword,
    })
  }

  const showFormError =
    mutation.error &&
    mutation.error.code !== 'CURRENT_PASSWORD_INCORRECT' &&
    mutation.error.code !== 'ACCOUNT_CHANGED'

  return (
    <form
      aria-describedby={showFormError ? 'change-password-form-error' : undefined}
      className="grid gap-4"
      noValidate
      onSubmit={handleSubmit(submit)}
    >
      <PasswordField
        autoComplete="current-password"
        error={errors.currentPassword?.message}
        label="Current password"
        required
        {...register('currentPassword', { validate: currentPasswordMessage })}
      />
      <PasswordField
        autoComplete="new-password"
        error={errors.newPassword?.message}
        helpText="Use 12–128 characters. Spaces and Unicode characters are allowed."
        label="New password"
        required
        {...register('newPassword', { validate: newPasswordValidationMessage })}
      />
      <PasswordField
        autoComplete="new-password"
        error={errors.confirmPassword?.message}
        label="Confirm new password"
        required
        {...register('confirmPassword', {
          required: 'Confirm your new password.',
          validate: (value) => value === getValues('newPassword') || 'Passwords do not match.',
        })}
      />
      <FormError
        id="change-password-form-error"
        message={showFormError ? passwordError(mutation.error) : null}
      />
      <Button
        className="!min-h-8 !px-3.5 !py-1.5 !text-xs !font-medium !rounded-lg"
        pending={mutation.isPending}
        pendingLabel="Changing password…"
        type="submit"
      >
        {submitLabel}
      </Button>
    </form>
  )
}