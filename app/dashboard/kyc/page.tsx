'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { RefreshCw, Eye, EyeOff, Loader2, CircleCheck, IdCard } from 'lucide-react'
import { adminAPI } from '../../../lib/api'
import { serif } from '../../../lib/fonts'
import { PageHeader, HeaderButton } from '../../../components/shell/PageHeader'

type Pending = { id: string; fullName: string; phone: string; email: string | null; bvn: string | null; nin: string | null; createdAt: string; trustScore: number | null }

const mask = (v?: string | null) => {
  if (!v) return null
  const d = String(v)
  return d.length < 7 ? d : d.slice(0, 3) + ' •••• ' + d.slice(-3)
}
const ago = (v: string) => {
  const m = Math.max(1, Math.round((Date.now() - new Date(v).getTime()) / 60000))
  if (m < 60) return `${m} minute${m === 1 ? '' : 's'} ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`
  const d = Math.round(h / 24)
  return `${d} day${d === 1 ? '' : 's'} ago`
}

export default function KYCPage() {
  const [pending, setPending] = useState<Pending[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [tick, setTick] = useState(0)
  const [pickedId, setPickedId] = useState<string | null>(null)
  const [revealed, setRevealed] = useState<Record<string, boolean>>({})
  const [confirming, setConfirming] = useState(false)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState<'' | 'approve' | 'reject'>('')
  const [error, setError] = useState('')
  const [done, setDone] = useState('')
  const doneTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    let live = true
    adminAPI
      .getKYCPending()
      .then((res) => {
        if (!live) return
        // Oldest first, so nobody waits longest.
        const list: Pending[] = (res.data?.data || []).slice().sort((a: Pending, b: Pending) => +new Date(a.createdAt) - +new Date(b.createdAt))
        setPending(list)
        setLoadError('')
      })
      .catch(() => live && setLoadError('Could not load the KYC queue. Check your connection, then press Refresh.'))
      .finally(() => live && setLoading(false))
    return () => {
      live = false
    }
  }, [tick])

  const selected = pending.find((p) => p.id === pickedId) || pending[0] || null

  const pick = (id: string) => {
    setPickedId(id)
    setConfirming(false)
    setReason('')
    setError('')
  }

  const afterAction = (msg: string, id: string) => {
    const idx = pending.findIndex((p) => p.id === id)
    const rest = pending.filter((p) => p.id !== id)
    setPending(rest)
    setPickedId(rest[Math.min(idx, rest.length - 1)]?.id ?? null)
    setConfirming(false)
    setReason('')
    setDone(msg)
    if (doneTimer.current) clearTimeout(doneTimer.current)
    doneTimer.current = setTimeout(() => setDone(''), 4000)
    window.dispatchEvent(new Event('owode:badges'))
  }

  const approve = async () => {
    if (!selected) return
    setBusy('approve')
    setError('')
    try {
      await adminAPI.verifyUser(selected.id)
      afterAction(`${selected.fullName} is now verified`, selected.id)
    } catch (e) {
      const err = e as { response?: { data?: { message?: string } } }
      setError(err.response?.data?.message || 'Approving failed. Try again.')
    } finally {
      setBusy('')
    }
  }

  const reject = async () => {
    if (!selected) return
    if (reason.trim().length < 5) {
      setError('Write the member a real reason, so they know what to fix.')
      return
    }
    setBusy('reject')
    setError('')
    try {
      await adminAPI.rejectKYC(selected.id, reason.trim())
      afterAction(`${selected.fullName} was told why and can send their details again`, selected.id)
    } catch (e) {
      const err = e as { response?: { data?: { message?: string } } }
      setError(err.response?.data?.message || 'Rejecting failed. Try again.')
    } finally {
      setBusy('')
    }
  }

  const oldest = pending[0]
  return (
    <div>
      <PageHeader
        title="KYC review"
        note={loading ? 'Loading…' : pending.length ? `${pending.length} waiting, the oldest joined ${ago(oldest.createdAt)}` : 'Nobody is waiting'}
        actions={
          <HeaderButton onClick={() => setTick((t) => t + 1)}>
            <RefreshCw size={16} aria-hidden="true" /> Refresh
          </HeaderButton>
        }
      />

      {loadError && <p role="alert" className="mb-4 border-l-[3px] border-[#B42318] bg-[#FEF3F2] px-4 py-3 text-sm text-[#912018]">{loadError}</p>}
      {done && (
        <p role="status" className="mb-4 flex items-center gap-2 rounded-md bg-[#E8F5EE] px-4 py-3 text-sm font-semibold text-[#0F7A4D]">
          <CircleCheck size={17} /> {done}
        </p>
      )}

      {loading ? (
        <p className="py-10 text-center text-[#5E6A80]">Loading the queue…</p>
      ) : !pending.length ? (
        <section className="rounded-md border border-[#DDE3EC] bg-white px-6 py-16 text-center">
          <IdCard size={28} className="mx-auto text-[#A9B8D6]" />
          <p className="mt-3 font-semibold">Nobody is waiting</p>
          <p className="mt-1 text-sm text-[#5E6A80]">When a member sends their BVN or NIN, they show up here for you to check.</p>
        </section>
      ) : (
        <div className="flex flex-wrap items-start gap-6">
          <section aria-label="Waiting" className="max-w-full flex-[1_1_280px] overflow-hidden rounded-md border border-[#DDE3EC] bg-white">
            <p className="border-b border-[#E3E8F0] px-5 py-3.5 text-xs font-semibold text-[#5E6A80]">Oldest first</p>
            <ul>
              {pending.map((p) => {
                const on = selected?.id === p.id
                return (
                  <li key={p.id}>
                    <button
                      onClick={() => pick(p.id)}
                      aria-pressed={on}
                      className={`flex w-full items-center gap-3 border-b border-[#EEF1F6] px-5 py-3.5 text-left transition ${on ? 'bg-[#EEF2F9] shadow-[inset_3px_0_0_#1E3561]' : 'hover:bg-[#F8F9FC]'}`}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{p.fullName}</span>
                        <span className="mt-0.5 block text-xs text-[#5E6A80]">{[p.bvn && 'BVN', p.nin && 'NIN'].filter(Boolean).join(' and ') || 'Nothing sent'}</span>
                      </span>
                      <span className={`text-xs whitespace-nowrap ${on ? 'text-[#2B3648]' : 'text-[#5E6A80]'}`}>{ago(p.createdAt)}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>

          {selected && (
            <section className="min-w-0 flex-[999_1_520px] rounded-md border border-[#DDE3EC] bg-white p-7">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className={`${serif.className} text-[28px] font-medium`}>{selected.fullName}</h2>
                  <p className="mt-1 text-sm text-[#5E6A80]">
                    {selected.phone}
                    {selected.email ? ` · ${selected.email}` : ''} · joined {ago(selected.createdAt)}
                  </p>
                </div>
                <Link href={`/dashboard/users?q=${encodeURIComponent(selected.phone)}`} className="text-sm font-semibold text-[#1E3561] hover:text-[#0F1E3D]">
                  Open member
                </Link>
              </div>

              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {(['bvn', 'nin'] as const).map((k) => {
                  const v = selected[k]
                  const key = selected.id + k
                  return (
                    <div key={k} className="rounded-md border border-[#E3E8F0] bg-[#F8F9FC] px-4 py-3.5">
                      <p className="text-xs font-semibold text-[#5E6A80]">{k === 'bvn' ? 'BVN' : 'NIN'}</p>
                      {v ? (
                        <div className="mt-1 flex items-center justify-between gap-3">
                          <span className={`${serif.className} text-xl tracking-wide tabular-nums`}>{revealed[key] ? v : mask(v)}</span>
                          <button
                            onClick={() => setRevealed((r) => ({ ...r, [key]: !r[key] }))}
                            aria-label={revealed[key] ? `Hide ${k.toUpperCase()}` : `Show full ${k.toUpperCase()}`}
                            className="rounded-md p-1.5 text-[#5E6A80] hover:bg-white hover:text-[#18233A]"
                          >
                            {revealed[key] ? <EyeOff size={17} /> : <Eye size={17} />}
                          </button>
                        </div>
                      ) : (
                        <p className="mt-1 text-sm text-[#5E6A80]">Not sent</p>
                      )}
                    </div>
                  )
                })}
              </div>

              <dl className="mt-6 grid grid-cols-[max-content_1fr] gap-x-5 gap-y-2.5 text-sm">
                <dt className="text-[#5E6A80]">Name on the account</dt>
                <dd className="font-semibold">{selected.fullName}</dd>
                <dt className="text-[#5E6A80]">Trust score</dt>
                <dd>{selected.trustScore != null ? `${Math.round(selected.trustScore)} of 100` : '—'}</dd>
                <dt className="text-[#5E6A80]">Joined</dt>
                <dd>{new Date(selected.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Lagos' })}</dd>
              </dl>
              <p className="mt-4 text-[13px] text-[#5E6A80]">Check the number against the name before you approve. Approving marks this member as verified.</p>

              <div className="mt-6 border-t border-[#E3E8F0] pt-5">
                <label htmlFor="reason" className="block text-sm font-semibold">Reason, if you reject</label>
                <textarea
                  id="reason"
                  rows={2}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. The BVN submitted does not match the registered name"
                  className="mt-2 block w-full resize-y rounded-md border border-[#C9D2E0] px-3.5 py-3 text-sm outline-none focus:border-[#344A7B] focus:ring-2 focus:ring-[#344A7B]/20"
                />
                <p className="mt-1.5 text-xs text-[#5E6A80]">Rejecting clears their BVN and NIN so they can send them again, and sends them this reason.</p>

                {error && <p role="alert" className="mt-4 border-l-[3px] border-[#B42318] bg-[#FEF3F2] px-4 py-3 text-sm text-[#912018]">{error}</p>}

                {confirming ? (
                  <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5 rounded-md bg-[#EEF2F9] px-4 py-3">
                    <span className="mr-auto text-sm font-semibold">Verify {selected.fullName}?</span>
                    <button onClick={() => setConfirming(false)} className="h-10 rounded-md border border-[#C9D2E0] bg-white px-4 text-sm font-semibold text-[#2B3648]">Cancel</button>
                    <button onClick={approve} disabled={busy !== ''} className="flex h-10 items-center gap-2 rounded-md bg-[#1E3561] px-5 text-sm font-semibold text-white hover:bg-[#0F1E3D] disabled:opacity-50">
                      {busy === 'approve' && <Loader2 size={16} className="animate-spin" />} Yes, verify
                    </button>
                  </div>
                ) : (
                  <div className="mt-5 flex flex-wrap justify-end gap-2.5">
                    <button onClick={reject} disabled={busy !== ''} className="flex h-11 items-center gap-2 rounded-md border border-[#E8B4B6] bg-white px-[18px] text-sm font-semibold text-[#C8202A] hover:bg-[#FEF3F2] disabled:opacity-50">
                      {busy === 'reject' && <Loader2 size={16} className="animate-spin" />} Reject and tell them
                    </button>
                    <button onClick={() => setConfirming(true)} disabled={busy !== ''} className="h-11 rounded-md bg-[#1E3561] px-[22px] text-sm font-semibold text-white hover:bg-[#0F1E3D] disabled:opacity-50">
                      Approve
                    </button>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  )
}
