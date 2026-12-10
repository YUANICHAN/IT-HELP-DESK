import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'

export default function PasswordInput({
  id,
  name,
  value,
  onChange,
  placeholder = '••••••••',
  autoComplete,
  required = false,
  disabled = false,
  className = '',
  ...props
}) {
  const [visible, setVisible] = useState(false)

  return (
    <div className="relative">
      <input
        id={id}
        name={name}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
        required={required}
        disabled={disabled}
        className={[
          'w-full h-9 pl-3 pr-9 text-xs bg-white border border-[#E7EAF0] rounded-[6px] text-[#172033]',
          'placeholder:text-[#98A2B3] focus:border-[#2563EB] focus:outline-none disabled:bg-[#F6F8FB] disabled:text-[#667085]',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
        {...props}
      />

      <button
        type="button"
        onClick={() => setVisible((prev) => !prev)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        title={visible ? 'Hide password' : 'Show password'}
        tabIndex={-1}
        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#667085] hover:text-[#172033] p-0.5 rounded focus:outline-none"
      >
        {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  )
}