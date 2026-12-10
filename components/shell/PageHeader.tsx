'use client'
// The navy page header used on every admin page: engraved lines like the sign-in page,
// a serif title, a short line above it, and the page's own buttons on the right.
import { ReactNode } from 'react'
import { Search } from 'lucide-react'
import { serif } from '../../lib/fonts'

export function PageHeader({ title, note, actions, overlap }: { title: ReactNode; note?: ReactNode; actions?: ReactNode; overlap?: boolean }) {
  return (
    <header className={`relative -mx-4 -mt-6 mb-6 overflow-hidden bg-[#0F1E3D] px-4 pt-6 sm:-mx-6 sm:px-6 lg:-mx-10 lg:-mt-8 lg:mb-8 lg:px-10 lg:pt-8 ${overlap ? 'pb-24' : 'pb-8'}`}>
      <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full">
        <defs>
          <pattern id="owode-engrave" width="160" height="14" patternUnits="userSpaceOnUse">
            <path d="M0 7 C 20 1, 60 1, 80 7 S 140 13, 160 7" fill="none" stroke="#8FA6D6" strokeOpacity="0.13" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#owode-engrave)" />
      </svg>
      <div className="relative flex flex-wrap items-end justify-between gap-5">
        <div className="min-w-0">
          {note && <p className="text-[13px] text-[#A9B8D6]">{note}</p>}
          <h1 className={`${serif.className} mt-1.5 text-[30px] font-medium leading-tight text-white sm:text-[40px]`}>{title}</h1>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
      </div>
    </header>
  )
}

export function HeaderButton({ children, onClick, disabled, kind = 'outline', type = 'button' }: {
  children: ReactNode; onClick?: () => void; disabled?: boolean; kind?: 'outline' | 'solid'; type?: 'button' | 'submit'
}) {
  const k = kind === 'solid'
    ? 'bg-white text-[#0F1E3D] hover:bg-[#E9EEF7]'
    : 'border border-white/25 text-white hover:bg-white/10'
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex h-[42px] items-center gap-2 rounded-md px-4 text-sm font-semibold transition disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${k}`}
    >
      {children}
    </button>
  )
}

export function HeaderSearch({ value, onChange, placeholder, label, onSubmit }: {
  value: string; onChange: (v: string) => void; placeholder: string; label?: string; onSubmit?: () => void
}) {
  return (
    <label className="flex h-[42px] w-[300px] max-w-full items-center gap-2.5 rounded-md border border-white/20 bg-white/[0.08] px-3.5 text-[#A9B8D6] focus-within:border-white/50">
      <Search size={17} aria-hidden="true" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && onSubmit?.()}
        placeholder={placeholder}
        aria-label={label ?? placeholder}
        className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-[#A9B8D6]/80"
      />
    </label>
  )
}
