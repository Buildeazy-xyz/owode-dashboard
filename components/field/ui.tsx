'use client'
import { ReactNode, useEffect, useState } from 'react'
import { X, Copy, Check, ImageOff, Loader2 } from 'lucide-react'
import { problem } from '../../lib/field'

type Tone = 'green' | 'amber' | 'red' | 'navy' | 'grey'
const tones: Record<Tone, string> = {
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  amber: 'bg-amber-50 text-amber-800 ring-amber-200',
  red: 'bg-red-50 text-red-700 ring-red-200',
  navy: 'bg-blue-50 text-blue-900 ring-blue-200',
  grey: 'bg-gray-100 text-gray-600 ring-gray-200',
}
const dots: Record<Tone, string> = { green: 'bg-emerald-500', amber: 'bg-amber-500', red: 'bg-red-500', navy: 'bg-blue-800', grey: 'bg-gray-400' }

export function Pill({ tone, children, live }: { tone: Tone; children: ReactNode; live?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset whitespace-nowrap ${tones[tone]}`}>
      <span className="relative flex h-2 w-2">
        {live && <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 ${dots[tone]}`} />}
        <span className={`relative inline-flex h-2 w-2 rounded-full ${dots[tone]}`} />
      </span>
      {children}
    </span>
  )
}

export function Avatar({ name, size = 'md' }: { name?: string | null; size?: 'md' | 'lg' }) {
  const initials = String(name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('')
  const s = size === 'lg' ? 'h-14 w-14 text-lg' : 'h-10 w-10 text-sm'
  return <div className={`${s} shrink-0 rounded-full bg-blue-900 text-amber-400 font-bold flex items-center justify-center`}>{initials}</div>
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-[1000] bg-slate-900/60 flex items-center justify-center p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={`bg-white rounded-3xl shadow-2xl w-full ${wide ? 'max-w-3xl' : 'max-w-md'} max-h-[92vh] overflow-y-auto`}>
        <div className="flex items-center justify-between px-6 pt-5 pb-3">
          <h2 className="text-lg font-bold text-blue-900">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="p-2 -mr-2 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100">
            <X size={18} />
          </button>
        </div>
        <div className="px-6 pb-6">{children}</div>
      </div>
    </div>
  )
}

export function CopyText({ text, label }: { text: string; label?: string }) {
  const [done, setDone] = useState(false)
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(text).then(() => {
          setDone(true)
          setTimeout(() => setDone(false), 1500)
        }).catch(() => {})
      }}
      className="inline-flex items-center gap-1.5 font-mono font-semibold text-gray-900 hover:text-blue-800"
      title="Copy"
    >
      {label ?? text}
      {done ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} className="text-gray-400" />}
    </button>
  )
}

export function ErrorBox({ children }: { children: ReactNode }) {
  return <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm">{children}</div>
}

export function Empty({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="text-center py-16 px-6">
      <div className="mx-auto mb-3 h-12 w-12 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center">{icon}</div>
      <p className="font-semibold text-gray-700">{title}</p>
      {children && <p className="text-sm text-gray-500 mt-1 max-w-sm mx-auto">{children}</p>}
    </div>
  )
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 text-blue-900 font-medium py-10 justify-center">
      <Loader2 size={18} className="animate-spin" /> {label ?? 'Loading…'}
    </div>
  )
}

// Photos (selfies, bank slips) need the admin token, so they are fetched, not linked.
export function Photo({ load, alt, className }: { load: () => Promise<{ mime: string; data: string }>; alt: string; className?: string }) {
  const [src, setSrc] = useState<string | null>(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    let live = true
    load().then((p) => live && setSrc(`data:${p.mime};base64,${p.data}`)).catch((e) => live && setErr(problem(e, 'Photo not available')))
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  if (err)
    return (
      <div className={`flex flex-col items-center justify-center gap-2 bg-gray-100 text-gray-400 text-xs ${className ?? ''}`}>
        <ImageOff size={20} /> {err}
      </div>
    )
  if (!src) return <div className={`animate-pulse bg-gray-100 ${className ?? ''}`} />
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} className={`object-cover ${className ?? ''}`} />
}

export function Btn({
  children, onClick, kind = 'primary', disabled, busy, type = 'button',
}: { children: ReactNode; onClick?: () => void; kind?: 'primary' | 'good' | 'danger' | 'red' | 'ghost' | 'gold'; disabled?: boolean; busy?: boolean; type?: 'button' | 'submit' }) {
  const k = {
    primary: 'bg-blue-900 text-white hover:bg-blue-950',
    good: 'bg-emerald-600 text-white hover:bg-emerald-700',
    danger: 'bg-white text-red-600 ring-1 ring-inset ring-red-200 hover:bg-red-50',
    red: 'bg-red-600 text-white hover:bg-red-700',
    ghost: 'bg-white text-gray-700 ring-1 ring-inset ring-gray-200 hover:bg-gray-50',
    gold: 'bg-amber-500 text-blue-950 hover:bg-amber-400',
  }[kind]
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || busy}
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${k}`}
    >
      {busy && <Loader2 size={15} className="animate-spin" />}
      {children}
    </button>
  )
}

export const inputCls =
  'w-full rounded-xl bg-gray-50 px-4 py-3 text-sm text-gray-900 ring-1 ring-inset ring-gray-200 outline-none focus:ring-2 focus:ring-blue-700 placeholder:text-gray-400'
