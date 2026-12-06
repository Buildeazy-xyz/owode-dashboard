'use client'
// Pieces shared by the ÈÈRÀ pages in the admin portal.
import Image from 'next/image'
import Link from 'next/link'
import { ReactNode } from 'react'
import { ArrowRight } from 'lucide-react'
import { Chart, chartValue } from '../../lib/eera'
import { serif } from '../../lib/fonts'

export function Panel({ children, className = '', label }: { children: ReactNode; className?: string; label?: string }) {
  return <section aria-label={label} className={`min-w-0 rounded-md border border-[#DDE3EC] bg-white ${className}`}>{children}</section>
}

export function PanelTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h2 className={`${serif.className} text-[22px] font-medium`}>{children}</h2>
      {aside && <div className="text-xs text-[#5E6A80]">{aside}</div>}
    </div>
  )
}

// "ÈÈRÀ 02 · Field Operations", with the ant mark, for the page header.
export function EeraNote({ no, role }: { no: string; role: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="inline-flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-white">
        <Image src="/eera-mark.png" alt="" width={18} height={18} />
      </span>
      ÈÈRÀ {no} · {role}
      <span className="text-[#7F91B8]">· Powered by Fadaka</span>
    </span>
  )
}

// ÈÈRÀ writes plain lines; "• " lines become a list. Nothing is rendered as HTML.
export function ReplyText({ text, size = 'md' }: { text: string; size?: 'md' | 'sm' }) {
  const blocks: { kind: 'p' | 'ul'; lines: string[] }[] = []
  for (const raw of String(text || '').split('\n')) {
    const line = raw.trim()
    if (!line) continue
    const bullet = /^[•\-*]\s+/.test(line)
    const kind = bullet ? 'ul' : 'p'
    const clean = line.replace(/^[•\-*]\s+/, '')
    const last = blocks[blocks.length - 1]
    if (kind === 'ul' && last?.kind === 'ul') last.lines.push(clean)
    else blocks.push({ kind, lines: [clean] })
  }
  const t = size === 'sm' ? 'text-[14px] leading-6' : 'text-[15px] leading-7'
  return (
    <div className={`space-y-2.5 text-[#18233A] ${t}`}>
      {blocks.map((b, i) =>
        b.kind === 'p' ? (
          <p key={i}>{b.lines[0]}</p>
        ) : (
          <ul key={i} className="space-y-1.5">
            {b.lines.map((l, j) => (
              <li key={j} className="relative pl-4 before:absolute before:top-[0.7em] before:left-0 before:h-1.5 before:w-1.5 before:rounded-full before:bg-[#E1262D]">
                {l}
              </li>
            ))}
          </ul>
        ),
      )}
    </div>
  )
}

// A small bar chart from ÈÈRÀ's numbers. The last bar (the latest) is red.
export function Bars({ chart }: { chart: Chart }) {
  const max = Math.max(1, ...chart.values.map((v) => Math.abs(v)))
  return (
    <figure className="mt-2">
      <figcaption className="mb-3 text-[13px] font-semibold text-[#5E6A80]">{chart.title}</figcaption>
      <div className="flex h-[168px] items-end gap-2" role="img" aria-label={`${chart.title}: ${chart.labels.map((l, i) => `${l} ${chartValue(chart.unit, chart.values[i])}`).join(', ')}`}>
        {chart.values.map((v, i) => {
          const last = i === chart.values.length - 1
          return (
            <div key={i} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
              <span className="text-[11px] font-semibold text-[#2B3648] tabular-nums">{chartValue(chart.unit, v)}</span>
              <span className={`block w-full max-w-[44px] rounded-t-[3px] ${last ? 'bg-[#E1262D]' : 'bg-[#1E3561]'}`} style={{ height: `${Math.max(2, (Math.abs(v) / max) * 120)}px` }} />
              <span className="w-full truncate text-center text-[11px] text-[#5E6A80]">{chart.labels[i]}</span>
            </div>
          )
        })}
      </div>
    </figure>
  )
}

export function DraftLinks({ ids }: { ids: string[] }) {
  if (!ids?.length) return null
  return (
    <Link href="/dashboard/eera/approvals" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-[#1E3561] hover:text-[#0F1E3D]">
      {ids.join(', ')} waiting in Approvals <ArrowRight size={15} aria-hidden="true" />
    </Link>
  )
}

export function Alert({ children }: { children: ReactNode }) {
  return <p role="alert" className="border-l-[3px] border-[#B42318] bg-[#FEF3F2] px-4 py-3 text-sm text-[#912018]">{children}</p>
}

export function Lines() {
  return (
    <div className="space-y-3" aria-hidden="true">
      {[92, 78, 85, 60, 70].map((w, i) => (
        <span key={i} className="block h-3.5 animate-pulse rounded bg-[#EEF1F6]" style={{ width: `${w}%` }} />
      ))}
    </div>
  )
}
