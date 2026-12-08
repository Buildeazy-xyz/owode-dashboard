'use client'
// OLCB, the OWODE Local Contributors Database: every Owodeexpress contributor with their photo, name,
// occupation and address, and the agent who collects from them. Photos are taken by agents in the app.
import { Suspense, useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, UserRound, Camera } from 'lucide-react'
import { field, Olcb, OlcbRow, naira, shortDate, problem } from '../../../lib/field'
import { Modal, Photo, Spinner, Empty } from '../../../components/field/ui'
import { PageHeader, HeaderSearch } from '../../../components/shell/PageHeader'
import { serif } from '../../../lib/fonts'

type PhotoFilter = '' | 'yes' | 'no'
const PER: Record<string, string> = { daily: 'a day', weekly: 'a week', monthly: 'a month' }

export default function OlcbPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <OlcbView />
    </Suspense>
  )
}

function OlcbView() {
  const [typed, setTyped] = useState('')
  const [q, setQ] = useState('')
  const [agent, setAgent] = useState('')
  const [photo, setPhoto] = useState<PhotoFilter>('')
  const [page, setPage] = useState(1)
  const [state, setState] = useState<{ key: string; data: Olcb | null; err: string }>({ key: '', data: null, err: '' })
  const [open, setOpen] = useState<OlcbRow | null>(null)

  // Search as you type, a moment after the last key.
  useEffect(() => {
    const t = setTimeout(() => {
      setQ(typed.trim())
      setPage(1)
    }, 400)
    return () => clearTimeout(t)
  }, [typed])

  const key = JSON.stringify({ q, agent, photo, page })
  useEffect(() => {
    let live = true
    field
      .olcb({ q, agent, photo, page })
      .then((data) => live && setState({ key, data, err: '' }))
      .catch((e) => live && setState({ key, data: null, err: problem(e, 'Could not load the contributors.') }))
    return () => {
      live = false
    }
  }, [key, q, agent, photo, page])

  const data = state.data
  const loading = state.key !== key && !state.err
  const counts = data?.counts

  const chips: { key: PhotoFilter; label: string; n?: number }[] = [
    { key: '', label: 'All', n: counts?.contributors },
    { key: 'yes', label: 'With photo', n: counts?.withPhoto },
    { key: 'no', label: 'No photo yet', n: counts?.noPhoto },
  ]

  return (
    <div>
      <PageHeader
        title="OLCB"
        note={counts ? `OWODE Local Contributors Database · ${counts.contributors.toLocaleString('en-NG')} contributors, ${counts.withPhoto.toLocaleString('en-NG')} with a photo` : 'OWODE Local Contributors Database'}
        actions={<HeaderSearch value={typed} onChange={setTyped} placeholder="Name, phone, occupation or address" />}
      />

      {state.err && <p role="alert" className="mb-4 border-l-[3px] border-[#B42318] bg-[#FEF3F2] px-4 py-3 text-sm text-[#912018]">{state.err}</p>}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Show" className="flex flex-wrap gap-1.5">
          {chips.map((c) => {
            const on = photo === c.key
            return (
              <button
                key={c.label}
                aria-pressed={on}
                onClick={() => {
                  setPhoto(c.key)
                  setPage(1)
                }}
                className={`h-9 rounded-full px-3.5 text-[13px] font-semibold transition ${on ? 'bg-[#1E3561] text-white' : 'border border-[#C9D2E0] bg-white text-[#2B3648] hover:bg-[#F5F7FB]'}`}
              >
                {c.label}
                {c.n != null && <span className={on ? 'font-medium text-white/75' : 'font-medium text-[#5E6A80]'}> {c.n.toLocaleString('en-NG')}</span>}
              </button>
            )
          })}
        </div>
        <label className="flex items-center gap-2 text-[13px] text-[#5E6A80]">
          Agent
          <select
            value={agent}
            onChange={(e) => {
              setAgent(e.target.value)
              setPage(1)
            }}
            className="h-9 max-w-[220px] rounded-md border border-[#C9D2E0] bg-white px-2.5 text-[13px] text-[#18233A]"
          >
            <option value="">All agents</option>
            {data?.agents.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </label>
      </div>

      <section className="overflow-hidden rounded-md border border-[#DDE3EC] bg-white">
        {!data && !state.err ? (
          <Spinner />
        ) : data && !data.contributors.length ? (
          <Empty icon={<UserRound size={20} />} title={q || agent || photo ? 'No contributors match' : 'No contributors yet'}>
            {q || agent || photo ? 'Try another search or filter.' : 'Contributors appear here when agents add them in Owodeexpress.'}
          </Empty>
        ) : data ? (
          <div className={`overflow-x-auto transition-opacity ${loading ? 'opacity-50' : ''}`}>
            <table className="w-full min-w-[960px] border-collapse text-sm">
              <thead>
                <tr className="bg-[#F8F9FC] text-left text-xs text-[#5E6A80]">
                  <th className="border-b border-[#E3E8F0] px-6 py-3 font-semibold">Contributor</th>
                  <th className="border-b border-[#E3E8F0] px-3 py-3 font-semibold">Occupation</th>
                  <th className="border-b border-[#E3E8F0] px-3 py-3 font-semibold">Address</th>
                  <th className="border-b border-[#E3E8F0] px-3 py-3 font-semibold">Agent</th>
                  <th className="border-b border-[#E3E8F0] px-3 py-3 text-right font-semibold">Plan</th>
                  <th className="border-b border-[#E3E8F0] px-3 py-3 font-semibold">Joined</th>
                  <th className="border-b border-[#E3E8F0] py-3 pr-6 pl-3"><span className="sr-only">Open</span></th>
                </tr>
              </thead>
              <tbody>
                {data.contributors.map((c) => (
                  <tr key={c.id} className="border-b border-[#EEF1F6] last:border-0 hover:bg-[#FAFBFD]">
                    <td className="px-6 py-3">
                      <button onClick={() => setOpen(c)} className="flex items-center gap-3 text-left">
                        <Face row={c} size="sm" />
                        <span className="min-w-0">
                          <span className="block font-semibold text-[#18233A]">{c.name}</span>
                          <span className="mt-0.5 block text-xs text-[#5E6A80]">{c.noPhone ? 'No phone yet' : c.phone}</span>
                        </span>
                      </button>
                    </td>
                    <td className="px-3 py-3 text-[#2B3648]">{c.occupation || <span className="text-[#8A94A6]">Not added</span>}</td>
                    <td className="max-w-[260px] px-3 py-3 text-[#2B3648]">
                      <span className="line-clamp-2">{[c.address, c.area].filter(Boolean).join(', ') || <span className="text-[#8A94A6]">Not added</span>}</span>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-[#2B3648]">{c.agent || '—'}</td>
                    <td className={`${serif.className} px-3 py-3 text-right text-[15px] whitespace-nowrap tabular-nums`}>
                      {naira(c.planAmount)} <span className="font-sans text-xs text-[#5E6A80]">{PER[c.frequency] || ''}</span>
                    </td>
                    <td className="px-3 py-3 text-[13px] whitespace-nowrap text-[#5E6A80]">{shortDate(c.joined)} {new Date(c.joined).getFullYear()}</td>
                    <td className="py-3 pr-6 pl-3 text-right">
                      <button onClick={() => setOpen(c)} className="inline-flex h-[34px] items-center rounded-md border border-[#C9D2E0] px-3 text-[13px] font-semibold text-[#1E3561] hover:bg-[#F5F7FB]">
                        Open
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {data && data.pages > 1 && (
          <div className="flex items-center justify-between border-t border-[#E3E8F0] px-6 py-3 text-[13px] text-[#5E6A80]">
            <span>
              Page {data.page} of {data.pages} · {data.total.toLocaleString('en-NG')} contributors
            </span>
            <div className="flex gap-2">
              <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} aria-label="Previous page" className="flex h-9 w-9 items-center justify-center rounded-md border border-[#C9D2E0] bg-white hover:bg-[#F5F7FB] disabled:opacity-40">
                <ChevronLeft size={16} />
              </button>
              <button disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)} aria-label="Next page" className="flex h-9 w-9 items-center justify-center rounded-md border border-[#C9D2E0] bg-white hover:bg-[#F5F7FB] disabled:opacity-40">
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </section>

      {open && (
        <Modal title={open.name} onClose={() => setOpen(null)}>
          <div className="flex flex-col items-center">
            <Face row={open} size="lg" />
            {!open.hasPhoto && (
              <p className="mt-3 flex items-center gap-1.5 text-sm text-[#5E6A80]">
                <Camera size={15} aria-hidden="true" /> No photo yet. {open.agent || 'Their agent'} can take it on the saver’s page in Owodeexpress.
              </p>
            )}
          </div>
          <dl className="mt-5 divide-y divide-[#EEF1F6] text-sm">
            <Row label="Phone" value={open.noPhone ? 'No phone yet' : open.phone} />
            <Row label="Occupation" value={open.occupation || 'Not added'} />
            <Row label="Address" value={open.address || 'Not added'} />
            {open.area && <Row label="Area or market" value={open.area} />}
            <Row label="Agent" value={open.agent || '—'} />
            <Row label="Plan" value={`${naira(open.planAmount)} ${PER[open.frequency] || ''}`} />
            <Row label="Joined" value={`${shortDate(open.joined)} ${new Date(open.joined).getFullYear()}`} />
            {open.hasPhoto && open.photoAt && <Row label="Photo taken" value={`${shortDate(open.photoAt)} ${new Date(open.photoAt).getFullYear()}`} />}
            {!open.isActive && <Row label="Status" value="Not active" />}
          </dl>
        </Modal>
      )}
    </div>
  )
}

function Face({ row, size }: { row: OlcbRow; size: 'sm' | 'lg' }) {
  const box = size === 'lg' ? 'h-44 w-44 text-5xl' : 'h-11 w-11 text-[16px]'
  if (!row.hasPhoto)
    return (
      <span className={`${serif.className} ${box} flex shrink-0 items-center justify-center rounded-full bg-[#EEF2F9] text-[#1E3561]`} aria-hidden="true">
        {row.name.charAt(0)}
      </span>
    )
  return <Photo key={`${row.id}-${row.photoAt}`} load={() => field.saverPhoto(row.id)} alt={`Photo of ${row.name}`} className={`${box} shrink-0 rounded-full`} />
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-4 py-2.5">
      <dt className="w-32 shrink-0 text-[#5E6A80]">{label}</dt>
      <dd className="font-medium text-[#18233A]">{value}</dd>
    </div>
  )
}
