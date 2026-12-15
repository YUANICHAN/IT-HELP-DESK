import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  Camera,
  KeyRound,
  Laptop,
  LogOut,
  RotateCcw,
  Trash2,
  UserRound,
} from 'lucide-react'
import ChangePasswordForm from '../features/auth/ChangePasswordForm.jsx'
import SessionList from '../features/auth/SessionList.jsx'
import {
  removeMyAvatar,
  updateMyProfile,
  uploadMyAvatar,
} from '../features/auth/api.js'
import { useAuth } from '../features/auth/useAuth.js'
import { authKeys } from '../shared/api/queryKeys.js'
import { getRoleBasePath, normalizeRole } from '../shared/config/navigation.js'
import { useToast } from '../shared/feedback/useToast.js'
import { confirmLogout, showLogoutToast } from '../shared/utils/confirmLogout.js'

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_AVATAR_BYTES = 2 * 1024 * 1024

export default function SecurityPage() {
  const auth = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { showToast } = useToast()
  const fileInputRef = useRef(null)

  const normalizedRole = normalizeRole(auth.user?.role)
  const basePath = getRoleBasePath(normalizedRole)
  const displayName = auth.user?.displayName || auth.user?.name || 'User'
  const email = auth.user?.email || 'Signed-in corporate account'
  const departmentName = auth.identity?.department?.name || 'Assigned Department'
  const savedAvatarUrl = auth.user?.avatarUrl || ''

  const [signingOut, setSigningOut] = useState(false)
  const [nameInput, setNameInput] = useState(displayName)
  const [phoneInput, setPhoneInput] = useState(auth.user?.phone || '')

  const [pendingAvatarFile, setPendingAvatarFile] = useState(null)
  const [pendingPreviewUrl, setPendingPreviewUrl] = useState('')
  const [pendingRemoveAvatar, setPendingRemoveAvatar] = useState(false)

  const [savingProfile, setSavingProfile] = useState(false)
  const [profileError, setProfileError] = useState('')

  useEffect(() => {
    return () => {
      if (pendingPreviewUrl) URL.revokeObjectURL(pendingPreviewUrl)
    }
  }, [pendingPreviewUrl])

  const initials = displayName
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  const effectivePreviewUrl = pendingRemoveAvatar
    ? ''
    : (pendingAvatarFile ? pendingPreviewUrl : '') || savedAvatarUrl

  const hasUnsavedChanges =
    Boolean(pendingAvatarFile) ||
    pendingRemoveAvatar ||
    nameInput.trim() !== displayName ||
    (phoneInput.trim() || '') !== (auth.user?.phone || '')

  function handleSelectAvatarFile(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setProfileError('')
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setProfileError('Please choose a JPEG, PNG, or WebP image.')
      return
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setProfileError('Image must be 2 MB or smaller.')
      return
    }

    setPendingRemoveAvatar(false)
    setPendingAvatarFile(file)
    setPendingPreviewUrl(URL.createObjectURL(file))
  }

  function handleStageRemoveAvatar() {
    setProfileError('')
    if (pendingAvatarFile) {
      setPendingAvatarFile(null)
      setPendingPreviewUrl('')
    } else if (savedAvatarUrl) {
      setPendingRemoveAvatar(true)
    }
  }

  function handleDiscardPhotoChanges() {
    setProfileError('')
    setPendingAvatarFile(null)
    setPendingPreviewUrl('')
    setPendingRemoveAvatar(false)
  }

  async function handleProfileSubmit(e) {
    e.preventDefault()
    setProfileError('')
    const trimmedName = nameInput.trim()
    if (trimmedName.length < 2) {
      setProfileError('Display name must be at least 2 characters.')
      return
    }

    setSavingProfile(true)
    try {
      let latestAvatarUrl = savedAvatarUrl || null

      if (pendingAvatarFile) {
        const uploadRes = await uploadMyAvatar(pendingAvatarFile)
        latestAvatarUrl =
          uploadRes?.data?.avatarUrl || uploadRes?.avatarUrl || latestAvatarUrl
      } else if (pendingRemoveAvatar && savedAvatarUrl) {
        await removeMyAvatar()
        latestAvatarUrl = null
      }

      const profileRes = await updateMyProfile({
        displayName: trimmedName,
        phone: phoneInput.trim() || null,
      })
      const updatedUser = profileRes?.data?.user || profileRes?.user

      queryClient.setQueryData(authKeys.me(), (prev) => {
        if (!prev) return prev
        return {
          ...prev,
          user: {
            ...prev.user,
            ...(updatedUser || {}),
            displayName: trimmedName,
            phone: phoneInput.trim() || undefined,
            avatarUrl: latestAvatarUrl,
          },
        }
      })
      await queryClient.invalidateQueries({ queryKey: authKeys.me() })

      setPendingAvatarFile(null)
      setPendingPreviewUrl('')
      setPendingRemoveAvatar(false)
      showToast('Profile changes saved.')
    } catch (err) {
      setProfileError(err?.message || 'Could not save profile changes.')
    } finally {
      setSavingProfile(false)
    }
  }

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
    const confirmed = await confirmLogout({
      displayName: auth.user?.displayName,
      role: auth.user?.role,
    })
    if (!confirmed) return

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
          <h1 className="font-semibold text-zinc-950 tracking-tight text-base">
            Account &amp; Security Settings
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Manage your profile details, authentication credentials, and active device sessions.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <Link
            to={`${basePath}/overview`}
            className="px-3 py-1.5 text-xs font-medium bg-white border border-zinc-200 rounded-lg text-zinc-950 hover:bg-zinc-50 no-underline inline-flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-zinc-500" />
            Back to Overview
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            disabled={signingOut}
            className="px-3 py-1.5 text-xs font-medium bg-white border border-zinc-200 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 rounded-lg text-zinc-950 inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
          >
            <LogOut className="w-3.5 h-3.5" />
            {signingOut ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </div>

      {/* 3. Profile Information & Photo Card */}
      <section
        aria-labelledby="profile-section-title"
        className="bg-white border border-zinc-200 rounded-xl overflow-hidden mb-5"
      >
        <div className="px-4 py-3.5 border-b border-zinc-200 bg-zinc-50/60 flex items-center justify-between gap-2.5">
          <div className="flex items-start gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-zinc-50 border border-zinc-200 text-zinc-900 flex items-center justify-center shrink-0 mt-0.5">
              <UserRound className="w-3.5 h-3.5" />
            </div>
            <div>
              <h2 id="profile-section-title" className="text-sm font-semibold text-zinc-950 tracking-tight">
                Profile Information
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Preview your new photo and update your display details, then click Save Profile.
              </p>
            </div>
          </div>

          {pendingAvatarFile || pendingRemoveAvatar ? (
            <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200 shrink-0 rounded-md">
              Unsaved photo preview
            </span>
          ) : null}
        </div>

        <form onSubmit={handleProfileSubmit} className="p-4 sm:p-5">
          {profileError ? (
            <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {profileError}
            </div>
          ) : null}

          <div className="flex flex-col md:flex-row gap-6 items-start">
            {/* Avatar Preview & Controls */}
            <div className="flex items-center gap-4 shrink-0">
              {effectivePreviewUrl ? (
                <img
                  src={effectivePreviewUrl}
                  alt={displayName}
                  className={`w-16 h-16 rounded-lg object-cover border ${
                    pendingAvatarFile
                      ? 'border-zinc-900 ring-2 ring-zinc-900/20'
                      : 'border-zinc-200'
                  }`}
                />
              ) : (
                <div className="w-16 h-16 rounded-lg bg-zinc-900 text-white text-base font-semibold flex items-center justify-center">
                  {initials || 'LF'}
                </div>
              )}

              <div className="space-y-1.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleSelectAvatarFile}
                  className="hidden"
                />
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    disabled={savingProfile}
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-1.5 text-xs font-medium bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg text-zinc-950 inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
                  >
                    <Camera className="w-3.5 h-3.5 text-zinc-500" />
                    {effectivePreviewUrl ? 'Change Photo' : 'Select Photo'}
                  </button>

                  {pendingAvatarFile || pendingRemoveAvatar ? (
                    <button
                      type="button"
                      disabled={savingProfile}
                      onClick={handleDiscardPhotoChanges}
                      className="px-2.5 py-1.5 text-xs font-medium bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg text-zinc-500 inline-flex items-center gap-1 transition-colors disabled:opacity-60"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Undo
                    </button>
                  ) : effectivePreviewUrl ? (
                    <button
                      type="button"
                      disabled={savingProfile}
                      onClick={handleStageRemoveAvatar}
                      className="px-2.5 py-1.5 text-xs font-medium bg-white border border-zinc-200 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 rounded-lg text-zinc-500 inline-flex items-center gap-1 transition-colors disabled:opacity-60"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  ) : null}
                </div>
                <p className="text-[11px] text-zinc-400">
                  {pendingAvatarFile
                    ? `Selected: ${pendingAvatarFile.name}`
                    : 'JPG, PNG, or WebP. Max 2 MB.'}
                </p>
              </div>
            </div>

            {/* Editable & Read-Only Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1 w-full">
              <div>
                <label
                  htmlFor="profile-display-name"
                  className="block text-xs font-medium text-zinc-950 mb-1"
                >
                  Display Name
                </label>
                <input
                  id="profile-display-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={150}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="w-full h-9 px-3 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-950 focus:border-zinc-900 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-phone"
                  className="block text-xs font-medium text-zinc-950 mb-1"
                >
                  Contact Phone <span className="text-zinc-400 font-normal">(Optional)</span>
                </label>
                <input
                  id="profile-phone"
                  type="text"
                  maxLength={32}
                  placeholder="+63 9XX XXX XXXX"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  className="w-full h-9 px-3 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1">
                  Corporate Email (Managed by Admin)
                </label>
                <input
                  type="text"
                  disabled
                  value={email}
                  className="w-full h-9 px-3 text-xs bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-500 cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1">
                  Department
                </label>
                <input
                  type="text"
                  disabled
                  value={departmentName}
                  className="w-full h-9 px-3 text-xs bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-500 cursor-not-allowed"
                />
              </div>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-zinc-200 flex justify-end">
            <button
              type="submit"
              disabled={savingProfile || !hasUnsavedChanges}
              className="px-4 py-1.5 text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {savingProfile ? 'Saving Changes…' : 'Save Profile'}
            </button>
          </div>
        </form>
      </section>

      {/* 4. Two-Column Password & Sessions Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Change Password Card */}
        <section
          aria-labelledby="password-section-title"
          className="lg:col-span-5 bg-white border border-zinc-200 rounded-xl overflow-hidden"
        >
          <div className="px-4 py-3.5 border-b border-zinc-200 bg-zinc-50/60 flex items-start gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-zinc-50 border border-zinc-200 text-zinc-900 flex items-center justify-center shrink-0 mt-0.5">
              <KeyRound className="w-3.5 h-3.5" />
            </div>
            <div>
              <h2
                id="password-section-title"
                className="text-sm font-semibold text-zinc-950 tracking-tight"
              >
                Change Password
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Updating your password issues a fresh session and signs out all other active browsers.
              </p>
            </div>
          </div>

          <div className="p-4 sm:p-5 [&_button:not([data-eye-toggle])]:!min-h-8 [&_button:not([data-eye-toggle])]:!px-3.5 [&_button:not([data-eye-toggle])]:!py-1.5 [&_button:not([data-eye-toggle])]:!text-xs [&_button:not([data-eye-toggle])]:!font-medium [&_button:not([data-eye-toggle])]:!rounded-lg">
            <ChangePasswordForm
              onAccountChanged={handleAccountChanged}
              onSuccess={handlePasswordChanged}
            />
          </div>
        </section>

        {/* Active Sessions Card */}
        <section
          aria-labelledby="sessions-section-title"
          className="lg:col-span-7 bg-white border border-zinc-200 rounded-xl overflow-hidden"
        >
          <div className="px-4 py-3.5 border-b border-zinc-200 bg-zinc-50/60 flex items-start gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-zinc-100 border border-zinc-200 text-zinc-950 flex items-center justify-center shrink-0 mt-0.5">
              <Laptop className="w-3.5 h-3.5" />
            </div>
            <div>
              <h2
                id="sessions-section-title"
                className="text-sm font-semibold text-zinc-950 tracking-tight"
              >
                Active Sessions
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Devices currently authenticated with your Lawflow account. Revoke any unrecognized session immediately.
              </p>
            </div>
          </div>

          <div className="p-4 sm:p-5 [&_button]:!min-h-8 [&_button]:!px-3 [&_button]:!py-1.5 [&_button]:!text-xs [&_button]:!font-medium [&_button]:!rounded-lg">
            <SessionList />
          </div>
        </section>
      </div>
    </div>
  )
}
