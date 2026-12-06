'use client'
// Messages ÈÈRÀ drafted (reminders to agents, messages to members). Nothing goes out on its own:
// an admin approves or rejects, and an approved draft can then be sent by SMS or app notification.
import { useEffect, useState } from 'react'
import { Check, Copy, Inbox, Loader2, Send, X } from 'lucide-react'
import { PageHeader } from '../../../../components/shell/PageHeader'
import { Panel, EeraNote, Alert, Lines } from '../../../../components/eera/parts'
import { eera, Draft, Inbox as InboxData, SendPreview, prepared } from '../../../../lib/eera'
import { problem } from '../../../../lib/field'

type Status = 'pending' | 'approved' | 'rejected'
const CHANNEL: Record<string, string> = { sms: 'SMS', whatsapp: 'WhatsApp', email: 'Email', in_app: 'In-app', push: 'App notification' }
const SKIP: Record<string, string> = { not_found: 'not found', more_than_one_match: 'reference matched more than one person', not_active: 'account switched off', no_app: 'no app notifications on', could_not_fill: 'details missing' }
const AGENT: Record<string, string> = { '02': 'Field', '04': 'Growth' }
const people = (n: number) => `${n} ${n === 1 ? 'person' : 'people'}`

export default function EeraApprovalsPage() {
  const [status, setStatus] = useState<Status>('pending')
  const [data, setData] = useState<{ status: Status; inbox?: InboxData; err?: string } | null>(null)
  const [tick, setTick] = useState(0)
  const [toast, setToast] = useState('')

  useEffect(() => {
    let live = true
    eera.approvals(status)
      .then((inbox) => live && setData({ status, inbox }))
      .catch((e) => live && setData({ status, err: problem(e, 'Couldn’t load the Approvals inbox.') }))
    return () => {
      live = false
    }
  }, [status, tick])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 4000)
    return () => clearTimeout(t)
  }, [toast])

  const reload = (msg?: string) => {
    if (msg) setToast(msg)
    setTick((t) => t + 1)
    window.dispatchEvent(new Event('owode:badges'))
  }
  const inbox = data?.status === status ? data.inbox : undefined
  const loading = data?.status !== status

  return (
    <div>
      <PageHeader title="Approvals" note={<EeraNote no="02 · 04" role="Messages waiting for you" />} />
      <p className="mb-6 max-w-3xl text-sm text-[#5E6A80]">
        Messages ÈÈRÀ drafted. Nothing goes out on its own: approve or reject each one. An approved message can then be sent to the agent or members by SMS or app notification. ÈÈRÀ never sees phone numbers; OWODE’s server sends it.
      </p>

      <div role="tablist" aria-label="Show" className="mb-6 flex flex-wrap gap-1 border-b border-[#DDE3EC]">
        {(['pending', 'approved', 'rejected'] as Status[]).map((k) => {
          const on = k === status
          const n = inbox?.counts[k]
          return (
            <button
              key={k}
              role="tab"
              aria-selected={on}
              onClick={() => setStatus(k)}
              className={`-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition ${on ? 'border-[#E1262D] text-[#0F1E3D]' : 'border-transparent text-[#5E6A80] hover:text-[#0F1E3D]'}`}
            >
              {k === 'pending' ? 'Waiting' : k === 'approved' ? 'Approved' : 'Rejected'}
              {n != null && <span className={`rounded-full px-2 py-0.5 text-xs ${on ? 'bg-[#0F1E3D] text-white' : 'bg-[#EEF1F6] text-[#2B3648]'}`}>{n}</span>}
            </button>
          )
        })}
      </div>

      <div aria-live="polite" className="space-y-4">
        {data?.err && <Alert>{data.err}</Alert>}
        {loading && !data?.err && <Panel className="p-6"><Lines /></Panel>}
        {inbox && !inbox.drafts.length && (
          <Panel className="px-6 py-14 text-center">
            <Inbox size={28} className="mx-auto text-[#8A94A6]" aria-hidden="true" />
            <p className="mt-3 font-semibold">{status === 'pending' ? 'Nothing waiting.' : 'Nothing here yet.'}</p>
            {status === 'pending' && <p className="mt-1 text-sm text-[#5E6A80]">Ask ÈÈRÀ Field to draft a reminder to an agent, or ÈÈRÀ Growth to draft a message for members.</p>}
          </Panel>
        )}
        {inbox?.drafts.map((d) => <DraftCard key={d.id} d={d} sendingOn={inbox.sendingOn} onDone={reload} />)}
      </div>

      {toast && (
        <div role="status" className="fixed right-8 bottom-8 z-50 rounded-md bg-[#0F1E3D] px-5 py-3 text-sm font-semibold text-white shadow-xl">
          {toast}
        </div>
      )}
    </div>
  )
}

function DraftCard({ d, sendingOn, onDone }: { d: Draft; sendingOn: boolean; onDone: (msg?: string) => void }) {
  const [busy, setBusy] = useState<'' | 'approve' | 'reject'>('')
  const [err, setErr] = useState('')
  const [copied, setCopied] = useState(false)
  const [open, setOpen] = useState(false)

  const decide = async (decision: 'approve' | 'reject') => {
    setBusy(decision)
    setErr('')
    try {
      await eera.decide(d.id, decision)
      onDone(decision === 'approve' ? `${d.id} approved — you can send it from the Approved tab` : `${d.id} rejected`)
    } catch (e) {
      setErr(problem(e))
      setBusy('')
    }
  }
  const copy = () => navigator.clipboard?.writeText(d.text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) }).catch(() => {})
  const canSend = d.status === 'approved' && !d.sample && sendingOn && d.send?.status !== 'sent' && d.send?.status !== 'sending'

  return (
    <Panel className="p-6">
      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
        <span className="text-sm font-bold text-[#0F1E3D]">{d.id}</span>
        <span className="rounded-full bg-[#EEF2F9] px-2.5 py-1 text-[#1E3561]">ÈÈRÀ {d.agent} {AGENT[d.agent] || ''}</span>
        <span className="rounded-full bg-[#F2F4F8] px-2.5 py-1 text-[#2B3648]">Drafted for {CHANNEL[d.channel] || d.channel}</span>
        {d.sample && <span className="rounded-full bg-[#FFF4E0] px-2.5 py-1 text-[#8A5A00]">Sample</span>}
      </div>
      <h3 className="mt-3 text-base font-semibold">{d.title}</h3>
      <p className="mt-0.5 text-sm text-[#5E6A80]">
        To {d.to}
        {d.audience && d.audience > 1 ? ` · ${people(d.audience)} when drafted` : ''} · {prepared(d.createdAt)}
      </p>
      <p className="mt-4 rounded-md bg-[#F5F7FB] px-4 py-3 text-[15px] leading-7 whitespace-pre-line">{d.text}</p>

      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <button type="button" onClick={copy} className="inline-flex h-10 items-center gap-1.5 rounded-md border border-[#C9D2E0] px-3.5 text-sm font-semibold text-[#1E3561] hover:bg-[#F2F4F8]">
          {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />} {copied ? 'Copied' : 'Copy text'}
        </button>
        {d.status === 'pending' && (
          <>
            <button type="button" onClick={() => decide('approve')} disabled={!!busy} className="inline-flex h-10 items-center gap-1.5 rounded-md bg-[#0F7A4D] px-4 text-sm font-semibold text-white hover:bg-[#0B6340] disabled:opacity-50">
              {busy === 'approve' ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <Check size={15} aria-hidden="true" />} Approve
            </button>
            <button type="button" onClick={() => decide('reject')} disabled={!!busy} className="inline-flex h-10 items-center gap-1.5 rounded-md border border-[#F1C4C4] px-4 text-sm font-semibold text-[#C8202A] hover:bg-[#FEF3F2] disabled:opacity-50">
              {busy === 'reject' ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <X size={15} aria-hidden="true" />} Reject
            </button>
          </>
        )}
        {canSend && !open && (
          <button type="button" onClick={() => setOpen(true)} className="inline-flex h-10 items-center gap-1.5 rounded-md bg-[#1E3561] px-4 text-sm font-semibold text-white hover:bg-[#0F1E3D]">
            <Send size={15} aria-hidden="true" /> {d.send ? 'Try sending again' : 'Send'}
          </button>
        )}
        {d.decidedAt && (
          <span className="text-xs text-[#5E6A80]">
            {d.status === 'approved' ? 'Approved' : 'Rejected'} by {d.decidedBy} · {prepared(d.decidedAt)}
          </span>
        )}
      </div>

      {err && <div className="mt-3"><Alert>{err}</Alert></div>}
      {d.status === 'approved' && d.sample && <p className="mt-3 text-sm text-[#5E6A80]">Sample draft: it can’t be sent to anyone.</p>}
      {d.status === 'approved' && !d.sample && !sendingOn && !d.send && (
        <p className="mt-3 text-sm text-[#5E6A80]">Sending isn’t switched on yet (EERA_SEND_SECRET on ÈÈRÀ and the OWODE server). Use Copy text for now.</p>
      )}
      <SendLine d={d} />
      {open && <SendBox d={d} onClose={() => setOpen(false)} onDone={onDone} />}
    </Panel>
  )
}

function SendLine({ d }: { d: Draft }) {
  const s = d.send
  if (!s) return null
  const skipped = Object.entries(s.result?.skipped || {}).filter(([, n]) => n).map(([k, n]) => `${n} ${SKIP[k] || k.replace(/_/g, ' ')}`).join(', ')
  if (s.status === 'sent')
    return (
      <p className="mt-3 text-sm text-[#0F7A4D]">
        <b>Sent by {CHANNEL[s.channel] || s.channel}</b> to {s.result?.sent ?? '?'} of {s.result?.total ?? '?'}
        {s.result?.failed ? ` · ${s.result.failed} failed` : ''}
        {skipped ? ` · skipped: ${skipped}` : ''} · by {s.by} · {prepared(s.at)}
        {s.message ? <><br />{s.message}</> : null}
      </p>
    )
  if (s.status === 'sending') return <p className="mt-3 text-sm text-[#5E6A80]">Sending…</p>
  return (
    <p className={`mt-3 text-sm ${s.status === 'failed' ? 'text-[#C8202A]' : 'text-[#8A5A00]'}`}>
      <b>{s.status === 'failed' ? 'Not sent' : 'Not sure it went out'}</b> · {s.message}
      {skipped ? ` · skipped: ${skipped}` : ''}
    </p>
  )
}

// Who it goes to now, how, and one clear button. Nothing goes out before that click.
function SendBox({ d, onClose, onDone }: { d: Draft; onClose: () => void; onDone: (msg?: string) => void }) {
  const [p, setP] = useState<{ data?: SendPreview; err?: string } | null>(null)
  const [ch, setCh] = useState('')
  const [sending, setSending] = useState(false)

  useEffect(() => {
    let live = true
    eera.sendPreview(d.id).then((data) => live && setP({ data })).catch((e) => live && setP({ err: problem(e, 'Couldn’t work out who it goes to.') }))
    return () => {
      live = false
    }
  }, [d.id])

  const pv = p?.data
  const channel = ch || pv?.suggested || 'sms'
  const go = async () => {
    setSending(true)
    let msg: string
    try {
      const r = await eera.send(d.id, channel)
      msg = r.send?.status === 'sent' ? `${d.id} sent to ${people(r.send.result?.sent || 0)}` : r.send?.message || `${d.id} not sent`
    } catch (e) {
      msg = problem(e, 'Couldn’t send it.')
    }
    onClose()
    onDone(msg)
  }

  return (
    <div className="mt-4 rounded-md border border-[#DDE3EC] bg-[#F8FAFC] p-5">
      {!p && <p className="flex items-center gap-2 text-sm text-[#5E6A80]"><Loader2 size={15} className="animate-spin" aria-hidden="true" /> Checking who it goes to…</p>}
      {p?.err && <Alert>{p.err}</Alert>}
      {pv && !pv.can && <Alert>{pv.reason}</Alert>}
      {pv?.can && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs text-[#5E6A80]">Goes to</p>
              <p className="mt-1 font-semibold">{pv.who}</p>
            </div>
            <div>
              <p className="text-xs text-[#5E6A80]">Send by</p>
              <div role="radiogroup" aria-label="Send by" className="mt-1 inline-flex rounded-md border border-[#C9D2E0] p-0.5">
                {Object.entries(pv.channels).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={channel === k}
                    onClick={() => setCh(k)}
                    className={`h-9 rounded px-3.5 text-sm font-semibold transition ${channel === k ? 'bg-[#1E3561] text-white' : 'text-[#2B3648] hover:bg-white'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
          {pv.note && <p className="text-sm text-[#5E6A80]">{pv.note}</p>}
          {/\{first_name\}/.test(pv.text) && <p className="text-sm text-[#5E6A80]">{'{first_name}'} becomes each person’s first name when OWODE sends it.</p>}
          {channel === 'push' && <p className="text-sm text-[#5E6A80]">Only people with the app and notifications on get it; the rest are skipped, not texted.</p>}
          {pv.again && <p className="text-sm text-[#8A5A00]">Last try: {pv.again.message || pv.again.status}</p>}
          <div className="flex flex-wrap gap-2.5">
            <button type="button" onClick={go} disabled={sending} className="inline-flex h-10 items-center gap-1.5 rounded-md bg-[#E1262D] px-4 text-sm font-semibold text-white hover:bg-[#C8202A] disabled:opacity-60">
              {sending ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <Send size={15} aria-hidden="true" />}
              {sending ? 'Sending…' : `Send ${pv.channels[channel]} to ${people(pv.count || 0)}`}
            </button>
            <button type="button" onClick={onClose} disabled={sending} className="inline-flex h-10 items-center rounded-md border border-[#C9D2E0] px-4 text-sm font-semibold text-[#1E3561] hover:bg-white">
              Cancel
            </button>
          </div>
        </div>
      )}
      {(p?.err || (pv && !pv.can)) && (
        <button type="button" onClick={onClose} className="mt-3 text-sm font-semibold text-[#1E3561]">Close</button>
      )}
    </div>
  )
}
