'use client'
import { Suspense, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  ChevronLeft, ChevronRight, ChevronRight as Go, UserPlus, MapPin, Banknote, Landmark, MessageSquareWarning,
  Users, RefreshCw, Footprints, CircleCheck, IdCard,
} from 'lucide-react'
import {
  field, Overview, DayBoard, DayRow, Handover, Withdrawal, Dispute, PaperCard,
  naira, lagosDay, shiftDay, clock, dateAndTime, shortDate, longDay, daysSince, hoursText, mapLink, problem, me,
} from '../../../lib/field'
import { Pill, Avatar, Modal, CopyText, ErrorBox, Empty, Spinner, Photo, Btn, inputCls } from '../../../components/field/ui'
import { PageHeader, HeaderButton } from '../../../components/shell/PageHeader'

type Tab = 'day' | 'handins' | 'withdrawals' | 'disputes' | 'cards' | 'agents'
const TABS: Tab[] = ['day', 'handins', 'withdrawals', 'disputes', 'cards', 'agents']
const okDate = (v: string | null) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null)

export default function FieldAgentsPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <FieldAgents />
    </Suspense>
  )
}

function FieldAgents() {
  const router = useRouter()
  const sp = useSearchParams()
  const tab = (TABS.includes(sp.get('tab') as Tab) ? sp.get('tab') : 'day') as Tab
  const today = lagosDay()
  const date = okDate(sp.get('date')) && okDate(sp.get('date'))! <= today ? okDate(sp.get('date'))! : today
  const isToday = date === today

  const [tick, setTick] = useState(0)
  const [ovState, setOvState] = useState<{ data: Overview | null; err: string }>({ data: null, err: '' })
  const [boardState, setBoardState] = useState<{ key: string; data: DayBoard | null; err: string }>({ key: '', data: null, err: '' })
  const [adding, setAdding] = useState(false)
  const [toast, setToast] = useState('')
  const refresh = () => setTick((t) => t + 1)

  const setParams = (next: Record<string, string | null>) => {
    const p = new URLSearchParams(sp.toString())
    for (const [k, v] of Object.entries(next)) {
      if (v == null) p.delete(k)
      else p.set(k, v)
    }
    if (p.get('date') === today) p.delete('date')
    if (p.get('tab') === 'day') p.delete('tab')
    const q = p.toString()
    router.replace(`/dashboard/agents${q ? '?' + q : ''}`, { scroll: false })
  }

  // Money waiting for you (hand-ins, withdrawals, disputes) and every agent.
  useEffect(() => {
    let live = true
    const load = () =>
      field.overview()
        .then((data) => live && setOvState({ data, err: '' }))
        .catch((e) => live && setOvState((s) => ({ data: s.data, err: problem(e, 'Could not load field agents') })))
    load()
    const t = setInterval(load, 60_000)
    return () => {
      live = false
      clearInterval(t)
    }
  }, [tick])

  // The day board for the chosen day. Today refreshes every minute.
  useEffect(() => {
    let live = true
    const load = () =>
      field.day(date)
        .then((data) => live && setBoardState({ key: date, data, err: '' }))
        .catch((e) => live && setBoardState((s) => ({ key: date, data: s.key === date ? s.data : null, err: problem(e, 'Could not load the day') })))
    load()
    const t = isToday ? setInterval(load, 60_000) : undefined
    return () => {
      live = false
      if (t) clearInterval(t)
    }
  }, [date, isToday, tick])

  const ov = ovState.data
  const ovErr = ovState.err
  const board = boardState.key === date ? boardState.data : null
  const boardErr = boardState.key === date ? boardState.err : ''

  const done = (m: string) => {
    setToast(m)
    setTimeout(() => setToast(''), 3500)
    refresh()
    window.dispatchEvent(new Event('owode:badges'))
  }

  const counts = ov?.totals
  const tabs: { key: Tab; label: string; count?: number; icon: React.ReactNode }[] = [
    { key: 'day', label: 'Day board', icon: <Footprints size={16} /> },
    { key: 'handins', label: 'Hand-ins', count: counts?.handInsWaiting, icon: <Landmark size={16} /> },
    { key: 'withdrawals', label: 'Withdrawals', count: counts?.withdrawalsWaiting, icon: <Banknote size={16} /> },
    { key: 'disputes', label: 'Disputes', count: counts?.disputes, icon: <MessageSquareWarning size={16} /> },
    { key: 'cards', label: 'Paper cards', count: counts?.cardsWaiting, icon: <IdCard size={16} /> },
    { key: 'agents', label: 'All agents', icon: <Users size={16} /> },
  ]

  return (
    <div>
      <PageHeader
        title="Field agents"
        note="Owodeexpress. Cash the agents collect is recorded here, never in anyone’s OWODE Alajo wallet."
        actions={
          <HeaderButton kind="solid" onClick={() => setAdding(true)}>
            <UserPlus size={16} aria-hidden="true" /> Add agent
          </HeaderButton>
        }
      />

      <div role="tablist" aria-label="Field agents" className="flex flex-wrap gap-2 mb-6 border-b border-gray-200">
        {tabs.map((t) => {
          const on = tab === t.key
          return (
            <button
              key={t.key}
              role="tab"
              aria-selected={on}
              onClick={() => setParams({ tab: t.key })}
              className={`-mb-px inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold border-b-2 transition ${
                on ? 'border-amber-500 text-blue-900' : 'border-transparent text-gray-500 hover:text-blue-900'
              }`}
            >
              {t.icon}
              {t.label}
              {!!t.count && <span className="min-w-5 h-5 px-1.5 rounded-full bg-amber-500 text-blue-950 text-xs font-bold flex items-center justify-center">{t.count}</span>}
            </button>
          )
        })}
      </div>

      {ovErr && tab !== 'day' && <ErrorBox>{ovErr}</ErrorBox>}

      {tab === 'day' && (
        <DayTab
          date={date}
          isToday={isToday}
          board={board}
          err={boardErr}
          ov={ov}
          onDate={(d) => setParams({ date: d })}
          onRefresh={refresh}
        />
      )}
      {tab === 'handins' && ov && <HandinsTab list={ov.handovers} onDone={done} />}
      {tab === 'withdrawals' && ov && <WithdrawalsTab list={ov.withdrawals} twoAdmins={ov.twoAdmins} onDone={done} />}
      {tab === 'disputes' && ov && <DisputesTab list={ov.disputes} onDone={done} />}
      {tab === 'cards' && ov && <CardsTab list={ov.cards || []} onDone={done} />}
      {tab === 'agents' && ov && <AgentsTab ov={ov} onAdd={() => setAdding(true)} />}
      {tab !== 'day' && !ov && !ovErr && <Spinner />}

      {adding && (
        <AddAgent
          onClose={() => setAdding(false)}
          onAdded={(m) => {
            setAdding(false)
            done(m)
          }}
        />
      )}
      {toast && (
        <div role="status" className="fixed bottom-6 left-1/2 -translate-x-1/2 ml-32 z-[1100] bg-blue-950 text-white rounded-2xl px-5 py-3 shadow-xl flex items-center gap-2 text-sm font-medium">
          <CircleCheck size={18} className="text-emerald-400" /> {toast}
        </div>
      )}
    </div>
  )
}

// ---------------- Day board ----------------
const dayStatus = (r: DayRow, isToday: boolean) => {
  if (!r.started) return { tone: 'grey' as const, text: 'Not started', sub: '' }
  if (r.endedAt) return { tone: 'navy' as const, text: `Ended ${clock(r.endedAt)}`, sub: `${clock(r.startedAt)} to ${clock(r.endedAt)}` }
  if (isToday) return { tone: 'green' as const, text: `Working since ${clock(r.startedAt)}`, sub: r.lastSeenAt ? `Last seen ${clock(r.lastSeenAt)}` : 'No activity yet', live: true }
  return { tone: 'amber' as const, text: 'Did not end the day', sub: `Started ${clock(r.startedAt)}${r.lastSeenAt ? ` · last seen ${clock(r.lastSeenAt)}` : ''}` }
}

function DayTab({ date, isToday, board, err, ov, onDate, onRefresh }: {
  date: string; isToday: boolean; board: DayBoard | null; err: string; ov: Overview | null
  onDate: (d: string) => void; onRefresh: () => void
}) {
  const since = useMemo(() => new Map((ov?.agents ?? []).map((a) => [a.id, a.cashSince])), [ov])
  const t = board?.totals
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-2">
          <button aria-label="Day before" onClick={() => onDate(shiftDay(date, -1))} className="h-10 w-10 rounded-xl bg-white ring-1 ring-gray-200 hover:bg-gray-50 flex items-center justify-center text-blue-900">
            <ChevronLeft size={18} />
          </button>
          <input
            type="date"
            value={date}
            max={lagosDay()}
            onChange={(e) => e.target.value && onDate(e.target.value)}
            className="h-10 rounded-xl bg-white ring-1 ring-gray-200 px-3 text-sm font-semibold text-blue-900"
            aria-label="Pick a day"
          />
          <button aria-label="Day after" disabled={isToday} onClick={() => onDate(shiftDay(date, 1))} className="h-10 w-10 rounded-xl bg-white ring-1 ring-gray-200 hover:bg-gray-50 flex items-center justify-center text-blue-900 disabled:opacity-40">
            <ChevronRight size={18} />
          </button>
          {!isToday && (
            <button onClick={() => onDate(lagosDay())} className="h-10 px-4 rounded-xl text-sm font-semibold text-blue-900 hover:bg-blue-50">
              Today
            </button>
          )}
        </div>
        <div className="flex items-center gap-3 text-sm text-gray-500">
          <span className="font-semibold text-blue-900">{isToday ? 'Today, ' : ''}{longDay(date)}</span>
          <button onClick={onRefresh} className="inline-flex items-center gap-1.5 hover:text-blue-900" aria-label="Refresh">
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      {err && <ErrorBox>{err}</ErrorBox>}
      {!board && !err && <Spinner />}

      {board && t && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <Stat label="Started" value={`${t.started} of ${t.agents}`} note={t.ended ? `${t.ended} ended the day` : isToday ? 'No one has ended yet' : 'No one ended the day'} />
            <Stat label="Collected" value={naira(t.collected)} note={`${t.payments} payment${t.payments === 1 ? '' : 's'}`} />
            <Stat label="Cash held by agents now" value={naira(t.cashInHand)} note="Not yet handed in to OWODE" accent={t.cashInHand > 0} />
            <Stat label="Not started" value={String(t.agents - t.started)} note={isToday ? 'Agents yet to start today' : 'Agents who did not work'} />
          </div>

          <div className="bg-white rounded-2xl ring-1 ring-gray-100 shadow-sm overflow-hidden">
            {board.agents.length === 0 ? (
              <Empty icon={<Users size={20} />} title="No agents yet">Add your first agent with the gold button above.</Empty>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-gray-500 bg-gray-50/70">
                      <th className="px-5 py-3 font-semibold">Agent</th>
                      <th className="px-4 py-3 font-semibold">Day</th>
                      <th className="px-4 py-3 font-semibold text-right">Hours</th>
                      <th className="px-4 py-3 font-semibold text-right">Payments</th>
                      <th className="px-4 py-3 font-semibold text-right">No payment</th>
                      <th className="px-4 py-3 font-semibold">Trail</th>
                      <th className="px-4 py-3 font-semibold text-right">Cash held now</th>
                      <th className="px-3 py-3" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {board.agents.map((r) => {
                      const st = dayStatus(r, isToday)
                      const held = daysSince(since.get(r.agentId))
                      return (
                        <tr key={r.agentId} className="hover:bg-blue-50/40">
                          <td className="px-5 py-3.5">
                            <Link href={`/dashboard/agents/${r.agentId}${isToday ? '' : `?date=${date}`}`} className="flex items-center gap-3 group">
                              <Avatar name={r.name} />
                              <div>
                                <p className="font-semibold text-gray-900 group-hover:text-blue-800">{r.name}</p>
                                <p className="text-xs text-gray-500">{r.phone}</p>
                              </div>
                            </Link>
                          </td>
                          <td className="px-4 py-3.5">
                            <Pill tone={st.tone} live={st.live}>{st.text}</Pill>
                            {st.sub && <p className="text-xs text-gray-500 mt-1">{st.sub}</p>}
                          </td>
                          <td className="px-4 py-3.5 text-right tabular-nums text-gray-700">{r.started ? hoursText(r.hours) : '—'}</td>
                          <td className="px-4 py-3.5 text-right">
                            <p className="font-semibold tabular-nums text-gray-900">{naira(r.collected)}</p>
                            <p className="text-xs text-gray-500">{r.payments} paid</p>
                          </td>
                          <td className="px-4 py-3.5 text-right tabular-nums text-gray-700">{r.noPayment || '—'}</td>
                          <td className="px-4 py-3.5">
                            {!r.started ? (
                              <span className="text-gray-400">—</span>
                            ) : r.trailPoints ? (
                              <span className="inline-flex items-center gap-1.5 text-gray-700">
                                <MapPin size={14} className="text-blue-800" /> {r.trailPoints} points
                                {isToday && r.trackingOn && !r.endedAt && <span className="text-emerald-600 font-semibold">· recording</span>}
                              </span>
                            ) : (
                              <span className="text-amber-700 text-xs font-semibold" title="The app sent no trail. Usually Expo Go, or location was switched off.">No trail recorded</span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            <p className={`font-semibold tabular-nums ${r.cashInHand ? 'text-gray-900' : 'text-gray-400'}`}>{naira(r.cashInHand)}</p>
                            {r.cashInHand > 0 && held >= 2 && <p className="text-xs font-semibold text-red-600">held {held} days</p>}
                          </td>
                          <td className="px-3 py-3.5 text-right">
                            <Link href={`/dashboard/agents/${r.agentId}${isToday ? '' : `?date=${date}`}`} aria-label={`Open ${r.name}'s day`} className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 hover:text-blue-900 hover:bg-white">
                              <Go size={18} />
                            </Link>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          {isToday && <p className="text-xs text-gray-400 mt-3">Updates every minute while you are on today.</p>}
        </>
      )}
    </div>
  )
}

function Stat({ label, value, note, accent }: { label: string; value: string; note?: string; accent?: boolean }) {
  return (
    <div className={`rounded-2xl p-5 ring-1 ${accent ? 'bg-blue-950 ring-blue-950 text-white' : 'bg-white ring-gray-100 shadow-sm'}`}>
      <p className={`text-xs font-semibold ${accent ? 'text-amber-400' : 'text-gray-500'}`}>{label}</p>
      <p className={`text-2xl font-bold mt-1 tabular-nums ${accent ? 'text-white' : 'text-blue-900'}`}>{value}</p>
      {note && <p className={`text-xs mt-1 ${accent ? 'text-white/60' : 'text-gray-400'}`}>{note}</p>}
    </div>
  )
}

// ---------------- Shared: confirm an action with an optional/required note ----------------
function ActionModal({
  title, children, noteLabel, noteRequired, confirm, kind = 'primary', onClose, run,
}: {
  title: string; children?: React.ReactNode; noteLabel?: string; noteRequired?: boolean; confirm: string
  kind?: 'primary' | 'good' | 'danger' | 'gold'; onClose: () => void; run: (note: string) => Promise<void>
}) {
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const submit = async () => {
    if (noteRequired && !note.trim()) {
      setErr(`${noteLabel ?? 'A note'} is needed`)
      return
    }
    setBusy(true)
    setErr('')
    try {
      await run(note.trim())
    } catch (e) {
      setErr(problem(e))
      setBusy(false)
    }
  }
  return (
    <Modal title={title} onClose={onClose}>
      <div className="space-y-4">
        {children}
        {noteLabel && (
          <label className="block">
            <span className="text-sm font-semibold text-blue-900">{noteLabel}{noteRequired ? '' : ' (optional)'}</span>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={300} className={`${inputCls} mt-2 resize-none`} />
          </label>
        )}
        {err && <ErrorBox>{err}</ErrorBox>}
        <div className="flex gap-3 pt-1">
          <Btn kind="ghost" onClick={onClose}>Cancel</Btn>
          <div className="flex-1" />
          <Btn kind={kind === 'danger' ? 'red' : kind} busy={busy} onClick={submit}>{confirm}</Btn>
        </div>
      </div>
    </Modal>
  )
}

// ---------------- Hand-ins ----------------
function HandinsTab({ list, onDone }: { list: Handover[]; onDone: (m: string) => void }) {
  const [slip, setSlip] = useState<Handover | null>(null)
  const [act, setAct] = useState<{ h: Handover; action: 'confirm' | 'reject' } | null>(null)
  if (!list.length)
    return (
      <Card>
        <Empty icon={<Landmark size={20} />} title="No hand-ins waiting">When an agent pays cash into the bank and sends the slip from Owodeexpress, it shows here for you to confirm.</Empty>
      </Card>
    )
  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-500">Check the slip against the bank account before you confirm. Rejecting puts the cash back on the agent.</p>
      {list.map((h) => {
        const diff = h.expectedAmount - h.declaredAmount
        return (
          <Card key={h.id}>
            <div className="p-5 flex flex-wrap gap-6 items-start">
              <button onClick={() => setSlip(h)} className="group relative h-28 w-24 shrink-0 overflow-hidden rounded-xl ring-1 ring-gray-200" aria-label="View bank slip">
                <Photo load={() => field.slip(h.id)} alt={`Bank slip ${h.reference}`} className="h-full w-full" />
                <span className="absolute inset-x-0 bottom-0 bg-blue-950/80 text-white text-[11px] font-semibold py-1 text-center group-hover:bg-blue-900">View slip</span>
              </button>
              <div className="flex-1 min-w-56">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-bold text-gray-900">{h.agent ?? 'Agent'}</p>
                  <span className="text-xs font-mono text-gray-500">{h.reference}</span>
                </div>
                <p className="text-sm text-gray-500 mt-0.5">Sent {dateAndTime(h.createdAt)} · {h.collectionCount} payment{h.collectionCount === 1 ? '' : 's'}</p>
                <p className="text-sm text-gray-700 mt-2">
                  {h.bankName ?? 'Bank not given'}
                  {h.depositReference && <> · ref <span className="font-mono">{h.depositReference}</span></>}
                </p>
              </div>
              <dl className="grid grid-cols-3 gap-x-3 sm:gap-x-6 gap-y-1 text-right">
                <dt className="text-xs text-gray-500">Should be</dt>
                <dt className="text-xs text-gray-500">Paid in</dt>
                <dt className="text-xs text-gray-500">{diff > 0 ? 'Short' : diff < 0 ? 'Over' : 'Difference'}</dt>
                <dd className="font-semibold tabular-nums text-gray-900">{naira(h.expectedAmount)}</dd>
                <dd className="font-semibold tabular-nums text-gray-900">{naira(h.declaredAmount)}</dd>
                <dd className={`font-bold tabular-nums ${diff > 0 ? 'text-red-600' : diff < 0 ? 'text-amber-700' : 'text-emerald-600'}`}>{diff ? naira(Math.abs(diff)) : 'None'}</dd>
              </dl>
            </div>
            <div className="px-5 py-3 bg-gray-50/70 border-t border-gray-100 flex gap-3 justify-end">
              <Btn kind="danger" onClick={() => setAct({ h, action: 'reject' })}>Reject</Btn>
              <Btn kind="good" onClick={() => setAct({ h, action: 'confirm' })}>Confirm hand-in</Btn>
            </div>
          </Card>
        )
      })}

      {slip && (
        <Modal title={`Bank slip · ${slip.reference}`} onClose={() => setSlip(null)} wide>
          <Photo load={() => field.slip(slip.id)} alt={`Bank slip ${slip.reference}`} className="w-full max-h-[70vh] !object-contain rounded-xl bg-gray-50" />
          <p className="text-sm text-gray-600 mt-3">
            {slip.agent} says {naira(slip.declaredAmount)} went into {slip.bankName ?? 'the bank'}
            {slip.depositReference ? `, reference ${slip.depositReference}` : ''}.
          </p>
        </Modal>
      )}
      {act && (
        <ActionModal
          title={act.action === 'confirm' ? 'Confirm this hand-in?' : 'Reject this hand-in?'}
          noteLabel={act.action === 'confirm' ? 'Note' : 'Why is it rejected?'}
          noteRequired={act.action === 'reject'}
          confirm={act.action === 'confirm' ? 'Yes, money is in the bank' : 'Reject hand-in'}
          kind={act.action === 'confirm' ? 'good' : 'danger'}
          onClose={() => setAct(null)}
          run={async (note) => {
            const r = await field.reviewHandover(act.h.id, act.action, note || undefined)
            setAct(null)
            onDone(r.status === 'CONFIRMED' ? `Hand-in ${r.reference} confirmed` : `Hand-in ${r.reference} rejected. The cash is back on ${act.h.agent ?? 'the agent'}.`)
          }}
        >
          {act.action === 'confirm' ? (
            <p className="text-sm text-gray-600">
              {`${naira(act.h.declaredAmount)} from ${act.h.agent ?? 'the agent'} is in OWODE’s account.`}
              {act.h.expectedAmount - act.h.declaredAmount > 0 && (
                <span className="block mt-2 font-semibold text-red-600">It is {naira(act.h.expectedAmount - act.h.declaredAmount)} short. Add a note on how it will be settled.</span>
              )}
            </p>
          ) : (
            <p className="text-sm text-gray-600">The {act.h.collectionCount} payments go back into {act.h.agent}&apos;s cash in hand, and they are told why.</p>
          )}
        </ActionModal>
      )}
    </div>
  )
}

// ---------------- Paper cards ----------------
const cardDay = (k: string) => new Date(k + 'T12:00:00+01:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Lagos' })
function CardsTab({ list, onDone }: { list: PaperCard[]; onDone: (m: string) => void }) {
  const [view, setView] = useState<PaperCard | null>(null)
  const [act, setAct] = useState<{ c: PaperCard; action: 'approve' | 'reject' } | null>(null)
  if (!list.length)
    return (
      <Card>
        <Empty icon={<IdCard size={20} />} title="No paper cards waiting">When an agent types what a saver already paid on a paper Ajọ card in Owodeexpress, it shows here. The payments are added only after you approve.</Empty>
      </Card>
    )
  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-500">The agent typed how long each saver has paid. Check it with the saver or their card before you approve: the number of payments, the amount and the last date.</p>
      {list.map((c) => (
        <Card key={c.id}>
          <div className="p-5 flex flex-wrap gap-6 items-start">
            {c.hasPhoto !== false ? (
              <button onClick={() => setView(c)} className="group relative h-28 w-24 shrink-0 overflow-hidden rounded-xl ring-1 ring-gray-200" aria-label="View card photo">
                <Photo load={() => field.cardPhoto(c.id)} alt={`Paper card ${c.reference}`} className="h-full w-full" />
                <span className="absolute inset-x-0 bottom-0 bg-blue-950/80 text-white text-[11px] font-semibold py-1 text-center group-hover:bg-blue-900">View card</span>
              </button>
            ) : null}
            <div className="flex-1 min-w-56">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="font-bold text-gray-900">{c.saver ?? 'Saver'}</p>
                <span className="text-xs font-mono text-gray-500">{c.reference}</span>
              </div>
              <p className="text-sm text-gray-500 mt-0.5">From {c.agent ?? 'the agent'} · sent {dateAndTime(c.at)}</p>
              <p className="text-sm text-gray-700 mt-2">{c.payments === 1 ? cardDay(c.lastDate) : `${cardDay(c.firstDate)} to ${cardDay(c.lastDate)}`}</p>
              {c.note && <p className="text-sm text-gray-500 mt-1">“{c.note}”</p>}
            </div>
            <dl className="grid grid-cols-3 gap-x-3 sm:gap-x-6 gap-y-1 text-right">
              <dt className="text-xs text-gray-500">Payments</dt>
              <dt className="text-xs text-gray-500">Each</dt>
              <dt className="text-xs text-gray-500">Total</dt>
              <dd className="font-semibold tabular-nums text-gray-900">{c.payments}</dd>
              <dd className="font-semibold tabular-nums text-gray-900">{naira(c.perPayment)}</dd>
              <dd className="font-bold tabular-nums text-blue-900">{naira(c.total)}</dd>
            </dl>
          </div>
          <div className="px-5 py-3 bg-gray-50/70 border-t border-gray-100 flex gap-3 justify-end">
            <Btn kind="danger" onClick={() => setAct({ c, action: 'reject' })}>Reject</Btn>
            <Btn kind="good" onClick={() => setAct({ c, action: 'approve' })}>Approve card</Btn>
          </div>
        </Card>
      ))}

      {view && (
        <Modal title={`Paper card · ${view.reference}`} onClose={() => setView(null)} wide>
          <Photo load={() => field.cardPhoto(view.id)} alt={`Paper card ${view.reference}`} className="w-full max-h-[70vh] !object-contain rounded-xl bg-gray-50" />
          <p className="text-sm text-gray-600 mt-3">
            {view.agent} says this card has {view.payments} payments of {naira(view.perPayment)}, the last on {cardDay(view.lastDate)}.
          </p>
        </Modal>
      )}
      {act && (
        <ActionModal
          title={act.action === 'approve' ? 'Approve this paper card?' : 'Reject this paper card?'}
          noteLabel={act.action === 'approve' ? 'Note' : 'Why is it rejected?'}
          noteRequired={act.action === 'reject'}
          confirm={act.action === 'approve' ? `Add ${act.c.payments} payments` : 'Reject card'}
          kind={act.action === 'approve' ? 'good' : 'danger'}
          onClose={() => setAct(null)}
          run={async (note) => {
            const r = await field.reviewCard(act.c.id, act.action, note || undefined)
            setAct(null)
            onDone(r.status === 'APPROVED' ? `${r.payments} payments (${naira(r.total)}) added for ${act.c.saver ?? 'the saver'}` : `Card ${r.reference} rejected. ${act.c.agent ?? 'The agent'} can send it again.`)
          }}
        >
          {act.action === 'approve' ? (
            <p className="text-sm text-gray-600">
              {`${act.c.payments} payments of ${naira(act.c.perPayment)} (${naira(act.c.total)}) are added to ${act.c.saver ?? 'the saver'}'s Ajọ, dated ${act.c.payments === 1 ? cardDay(act.c.lastDate) : `${cardDay(act.c.firstDate)} to ${cardDay(act.c.lastDate)}`}. They are not cash the agent holds.`}
            </p>
          ) : (
            <p className="text-sm text-gray-600">Nothing is added. {act.c.agent ?? 'The agent'} sees your reason and can send the card again.</p>
          )}
        </ActionModal>
      )}
    </div>
  )
}

// ---------------- Withdrawals ----------------
// The contributor proves they asked for this withdrawal: OWODE texted them a code; the admin calls and asks
// for it. Contributors with no phone: the code went to the admins, to be entered only after seeing or calling them.
function PayoutCodeBox({ w, onDone }: { w: Withdrawal; onDone: (m: string) => void }) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState<'' | 'send' | 'confirm'>('')
  const [err, setErr] = useState('')
  const [sent, setSent] = useState(false)
  const name = w.saver ?? 'the contributor'
  const noCodeYet = !w.codeSentAt && !sent
  const send = async () => {
    setBusy('send'); setErr('')
    try {
      const r = await field.sendPayoutCode(w.id)
      setSent(true); setCode('')
      onDone(r.sentTo === 'saver' ? `New code sent to ${name}'s phone.` : `${name} has no phone: the code was sent to the admins by SMS.`)
    } catch (e) { setErr(problem(e)) } finally { setBusy('') }
  }
  const confirm = async () => {
    setBusy('confirm'); setErr('')
    try {
      await field.confirmPayoutCode(w.id, code)
      onDone(`${w.reference}: code correct. ${name} confirmed. You can now pay it.`)
    } catch (e) { setErr(problem(e)) } finally { setBusy('') }
  }
  return (
    <div className="mx-5 mb-4 rounded-xl bg-amber-50 ring-1 ring-amber-200 p-4">
      <p className="text-sm font-bold text-amber-900">Step 1: confirm it is really {name}</p>
      <p className="mt-1 text-sm text-amber-900/80">
        {noCodeYet
          ? 'This request came in before payout codes. Send a code, then ask the contributor for it.'
          : w.codeTo === 'admins'
            ? `${name} has no phone, so the code went to the admins by SMS. Enter it only after you have seen or called ${name}.`
            : <>OWODE texted {name} a 6-digit code{w.saverPhone ? <> on <b className="tabular-nums">{w.saverPhone}</b></> : null}. Call them and ask for it. Never take the code from the agent.</>}
      </p>
      {w.codeExpired && !sent && <p className="mt-1 text-xs font-semibold text-red-700">This code has expired. Send a new one.</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {!noCodeYet && (
          <>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="6-digit code"
              aria-label={`Payout code for ${w.reference}`}
              className={inputCls.replace('w-full', '') + ' w-44 tracking-[0.3em] tabular-nums'}
            />
            <Btn kind="primary" disabled={code.length !== 6 || !!busy} onClick={confirm}>{busy === 'confirm' ? 'Checking…' : 'Confirm code'}</Btn>
          </>
        )}
        <Btn kind={noCodeYet ? 'primary' : 'ghost'} disabled={!!busy} onClick={send}>{busy === 'send' ? 'Sending…' : noCodeYet ? 'Send code' : 'Send new code'}</Btn>
      </div>
      {err && <p className="mt-2 text-sm font-medium text-red-700">{err}</p>}
    </div>
  )
}

function WithdrawalsTab({ list, twoAdmins, onDone }: { list: Withdrawal[]; twoAdmins: boolean; onDone: (m: string) => void }) {
  const [act, setAct] = useState<{ w: Withdrawal; action: 'approve' | 'paid' | 'reject' } | null>(null)
  const myId = me().id
  if (!list.length)
    return (
      <Card>
        <Empty icon={<Banknote size={20} />} title="No withdrawals to pay">When a saver asks their agent for their money, it shows here. You send it by bank transfer, then mark it paid.</Empty>
      </Card>
    )
  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-500">
        Send the payout by bank transfer first, then mark it paid. The saver gets an SMS.
        {twoAdmins && ' Two admins are needed: one approves, a different one marks it paid.'}
      </p>
      {list.map((w) => {
        const waitingSecond = w.status === 'APPROVED'
        const iApproved = waitingSecond && !!myId && w.firstApprovedBy === myId
        const needsCode = !!w.codeOn && !w.confirmedAt
        return (
          <Card key={w.id}>
            <div className="p-5 grid gap-6 md:grid-cols-[1fr_auto_auto] items-start">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-bold text-gray-900">{w.saver ?? 'Saver'}</p>
                  <span className="text-xs font-mono text-gray-500">{w.reference}</span>
                  {waitingSecond && <Pill tone="amber">Approved, waiting for a second admin</Pill>}
                  {w.codeOn && w.confirmedAt && <Pill tone="green">Contributor confirmed</Pill>}
                </div>
                <p className="text-sm text-gray-500 mt-0.5">Asked {dateAndTime(w.at)} through {w.agent ?? 'their agent'}</p>
                <p className="text-sm text-gray-600 mt-3">
                  {naira(w.amount)} taken out
                  {w.commission > 0 ? <> · OWODE commission {naira(w.commission)}</> : <> · no commission due</>}
                </p>
              </div>
              <div className="rounded-xl bg-gray-50 ring-1 ring-gray-100 px-4 py-3 min-w-60">
                <p className="text-xs text-gray-500">{w.bankName}</p>
                <CopyText text={w.accountNumber} />
                <p className="text-sm font-semibold text-gray-800 mt-0.5">{w.accountName}</p>
              </div>
              <div className="text-right">
                <p className="text-xs font-semibold text-gray-500">Send</p>
                <p className="text-3xl font-bold text-blue-900 tabular-nums">{naira(w.payout)}</p>
              </div>
            </div>
            {needsCode && <PayoutCodeBox w={w} onDone={onDone} />}
            <div className="px-5 py-3 bg-gray-50/70 border-t border-gray-100 flex flex-wrap gap-3 justify-end items-center">
              {needsCode && <span className="text-xs text-gray-500 mr-auto">Enter the contributor&apos;s code first.</span>}
              {iApproved && <span className="text-xs text-gray-500 mr-auto">You approved this. A different admin marks it paid.</span>}
              <Btn kind="danger" onClick={() => setAct({ w, action: 'reject' })}>Decline</Btn>
              {twoAdmins && !waitingSecond ? (
                <Btn kind="primary" disabled={needsCode} onClick={() => setAct({ w, action: 'approve' })}>Approve</Btn>
              ) : (
                <Btn kind="good" disabled={iApproved || needsCode} onClick={() => setAct({ w, action: 'paid' })}>Mark as paid</Btn>
              )}
            </div>
          </Card>
        )
      })}

      {act && (
        <ActionModal
          title={act.action === 'paid' ? `Have you sent ${naira(act.w.payout)}?` : act.action === 'approve' ? 'Approve this withdrawal?' : 'Decline this withdrawal?'}
          noteLabel={act.action === 'reject' ? 'Why is it declined?' : undefined}
          noteRequired={act.action === 'reject'}
          confirm={act.action === 'paid' ? 'Yes, I have sent it' : act.action === 'approve' ? 'Approve' : 'Decline withdrawal'}
          kind={act.action === 'paid' ? 'good' : act.action === 'approve' ? 'primary' : 'danger'}
          onClose={() => setAct(null)}
          run={async (note) => {
            const r = await field.reviewWithdrawal(act.w.id, act.action, note || undefined)
            setAct(null)
            onDone(
              r.status === 'PAID' ? `${act.w.reference} marked paid. ${act.w.saver ?? 'The saver'} gets an SMS.`
                : r.status === 'APPROVED' ? `${act.w.reference} approved. A different admin now marks it paid.`
                : `${act.w.reference} declined. ${act.w.saver ?? 'The saver'} is told.`,
            )
          }}
        >
          {act.action === 'reject' ? (
            <p className="text-sm text-gray-600">{act.w.saver}&apos;s savings stay as they are. They get an SMS that it was declined and their agent will explain.</p>
          ) : (
            <div className="rounded-xl bg-gray-50 ring-1 ring-gray-100 p-4 text-sm">
              <p className="text-gray-500">{act.action === 'paid' ? 'Transfer sent to' : 'It will be sent to'}</p>
              <p className="font-semibold text-gray-900 mt-1">{act.w.accountName}</p>
              <p className="text-gray-700">{act.w.bankName} · <span className="font-mono">{act.w.accountNumber}</span></p>
              <p className="text-2xl font-bold text-blue-900 mt-2 tabular-nums">{naira(act.w.payout)}</p>
              {act.action === 'paid' && <p className="text-gray-500 mt-2">This cannot be undone. {act.w.saver} gets an SMS saying it is paid.</p>}
            </div>
          )}
        </ActionModal>
      )}
    </div>
  )
}

// ---------------- Disputes ----------------
function DisputesTab({ list, onDone }: { list: Dispute[]; onDone: (m: string) => void }) {
  const [act, setAct] = useState<{ d: Dispute; action: 'keep' | 'void' } | null>(null)
  if (!list.length)
    return (
      <Card>
        <Empty icon={<MessageSquareWarning size={20} />} title="No disputes">If a saver says a payment their agent recorded is wrong, it shows here for you to settle.</Empty>
      </Card>
    )
  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-500">Speak to the saver and the agent first. Keep the payment if it was real, or void it if it should not count.</p>
      {list.map((d) => {
        const where = mapLink(d.latitude, d.longitude)
        return (
          <Card key={d.id}>
            <div className="p-5 flex flex-wrap gap-6 items-start">
              <div className="flex-1 min-w-64">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-bold text-gray-900">{d.saver ?? 'Saver'}</p>
                  <span className="text-xs font-mono text-gray-500">{d.reference}</span>
                </div>
                <p className="text-sm text-gray-500 mt-0.5">
                  Recorded by {d.agent ?? 'agent'} on {dateAndTime(d.at)}
                  {where && (
                    <>
                      {' · '}
                      <a href={where} target="_blank" rel="noreferrer" className="text-blue-800 font-semibold hover:underline">where it was recorded</a>
                    </>
                  )}
                </p>
                <blockquote className="mt-3 border-l-4 border-amber-400 bg-amber-50/60 px-4 py-2 text-sm text-gray-800 rounded-r-lg">
                  {d.reason || 'No reason given'}
                  <span className="block text-xs text-gray-500 mt-1">Saver said this {dateAndTime(d.disputedAt)}</span>
                </blockquote>
              </div>
              <div className="text-right">
                <p className="text-xs font-semibold text-gray-500">Payment</p>
                <p className="text-2xl font-bold text-blue-900 tabular-nums">{naira(d.amount)}</p>
              </div>
            </div>
            <div className="px-5 py-3 bg-gray-50/70 border-t border-gray-100 flex gap-3 justify-end">
              <Btn kind="danger" onClick={() => setAct({ d, action: 'void' })}>Void payment</Btn>
              <Btn kind="primary" onClick={() => setAct({ d, action: 'keep' })}>Keep payment</Btn>
            </div>
          </Card>
        )
      })}
      {act && (
        <ActionModal
          title={act.action === 'keep' ? 'Keep this payment?' : 'Void this payment?'}
          noteLabel="What was found"
          noteRequired
          confirm={act.action === 'keep' ? 'Keep payment' : 'Void payment'}
          kind={act.action === 'keep' ? 'primary' : 'danger'}
          onClose={() => setAct(null)}
          run={async (note) => {
            const r = await field.resolveDispute(act.d.id, act.action, note)
            setAct(null)
            onDone(r.status === 'VOIDED' ? `${r.reference} voided` : `${r.reference} kept`)
          }}
        >
          <p className="text-sm text-gray-600">
            {act.action === 'keep'
              ? `${naira(act.d.amount)} counts again in ${act.d.saver}'s savings.`
              : `${naira(act.d.amount)} comes off ${act.d.saver}'s savings and off ${act.d.agent}'s cash in hand.`}
          </p>
        </ActionModal>
      )}
    </div>
  )
}

// ---------------- All agents ----------------
function AgentsTab({ ov, onAdd }: { ov: Overview; onAdd: () => void }) {
  if (!ov.agents.length)
    return (
      <Card>
        <Empty icon={<Users size={20} />} title="No agents yet">
          <button onClick={onAdd} className="text-blue-800 font-semibold hover:underline">Add your first agent</button>
        </Empty>
      </Card>
    )
  return (
    <Card>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-gray-500 bg-gray-50/70">
              <th className="px-5 py-3 font-semibold">Agent</th>
              <th className="px-4 py-3 font-semibold text-right">Savers</th>
              <th className="px-4 py-3 font-semibold text-right">Today</th>
              <th className="px-4 py-3 font-semibold text-right">Cash held</th>
              <th className="px-4 py-3 font-semibold">Oldest cash</th>
              <th className="px-4 py-3 font-semibold">Last hand-in confirmed</th>
              <th className="px-4 py-3 font-semibold">Account</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {ov.agents.map((a) => {
              const held = daysSince(a.cashSince)
              return (
                <tr key={a.id} className="hover:bg-blue-50/40">
                  <td className="px-5 py-3.5">
                    <Link href={`/dashboard/agents/${a.id}`} className="flex items-center gap-3 group">
                      <Avatar name={a.name} />
                      <div>
                        <p className="font-semibold text-gray-900 group-hover:text-blue-800">{a.name}</p>
                        <p className="text-xs text-gray-500">{a.phone}</p>
                      </div>
                    </Link>
                  </td>
                  <td className="px-4 py-3.5 text-right tabular-nums">{a.savers}</td>
                  <td className="px-4 py-3.5 text-right">
                    <p className="font-semibold tabular-nums">{naira(a.todayTotal)}</p>
                    <p className="text-xs text-gray-500">{a.todayCount} paid{a.noPaymentToday ? ` · ${a.noPaymentToday} no payment` : ''}</p>
                  </td>
                  <td className="px-4 py-3.5 text-right font-semibold tabular-nums">{naira(a.cashInHand)}</td>
                  <td className="px-4 py-3.5">
                    {a.cashInHand > 0 ? (
                      <span className={held >= 2 ? 'text-red-600 font-semibold' : 'text-gray-700'}>
                        since {shortDate(a.cashSince)}{held >= 2 ? ` (${held} days)` : ''}
                      </span>
                    ) : (
                      <span className="text-gray-400">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-gray-700">{a.lastConfirmedHandIn ? shortDate(a.lastConfirmedHandIn) : <span className="text-gray-400">Never</span>}</td>
                  <td className="px-4 py-3.5">{a.isActive ? <Pill tone="green">Active</Pill> : <Pill tone="grey">Switched off</Pill>}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

// ---------------- Add agent ----------------
function AddAgent({ onClose, onAdded }: { onClose: () => void; onAdded: (m: string) => void }) {
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr('')
    if (!name.trim()) return setErr('Enter the agent’s full name')
    if (!/^0[789][01]\d{8}$/.test(phone.replace(/\D/g, ''))) return setErr('Enter an 11-digit Nigerian phone number, like 08031234567')
    setBusy(true)
    try {
      const r = await field.addAgent(name.trim(), phone.replace(/\D/g, ''))
      onAdded(r.hadAccount ? `${r.name}'s OWODE account is now an agent account` : `${r.name} added. They get an SMS to set their password.`)
    } catch (e) {
      setErr(problem(e, 'Could not add the agent'))
      setBusy(false)
    }
  }
  return (
    <Modal title="Add an agent" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <label className="block">
          <span className="text-sm font-semibold text-blue-900">Full name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} className={`${inputCls} mt-2`} placeholder="As on their ID" autoFocus maxLength={80} />
        </label>
        <label className="block">
          <span className="text-sm font-semibold text-blue-900">Phone number</span>
          <input value={phone} onChange={(e) => setPhone(e.target.value)} className={`${inputCls} mt-2`} placeholder="08031234567" inputMode="numeric" maxLength={14} />
        </label>
        <div className="rounded-xl bg-blue-50 px-4 py-3 text-sm text-blue-950 space-y-1">
          <p>You don&apos;t set a password. The agent gets an SMS, opens Owodeexpress, taps <b>Forgot password</b> and sets their own.</p>
          <p className="text-blue-900/70">If this number already has an OWODE Alajo account with an empty wallet, that account becomes an agent account and can no longer save in Alajo.</p>
        </div>
        {err && <ErrorBox>{err}</ErrorBox>}
        <div className="flex gap-3">
          <Btn kind="ghost" onClick={onClose}>Cancel</Btn>
          <div className="flex-1" />
          <Btn kind="gold" type="submit" busy={busy}>
            Add agent
          </Btn>
        </div>
      </form>
    </Modal>
  )
}

function Card({ children }: { children: React.ReactNode }) {
  return <div className="bg-white rounded-2xl ring-1 ring-gray-100 shadow-sm overflow-hidden">{children}</div>
}
