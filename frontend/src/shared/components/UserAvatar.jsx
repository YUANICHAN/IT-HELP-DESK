import { useState } from 'react'

export default function UserAvatar({ name = '', avatarUrl, profilePictureUrl }) {
  const [failedUrl, setFailedUrl] = useState(null)
  const imageUrl = avatarUrl || profilePictureUrl
  const initials = name.trim().split(/\s+/).slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '').join('') || 'U'

  if (imageUrl && imageUrl !== failedUrl) {
    return (
      <img
        src={imageUrl}
        alt=""
        onError={() => setFailedUrl(imageUrl)}
        className="h-7 w-7 shrink-0 rounded-lg border border-zinc-200 object-cover"
      />
    )
  }

  return (
    <span
      aria-hidden="true"
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-100 text-[10px] font-semibold text-zinc-700"
    >
      {initials}
    </span>
  )
}
