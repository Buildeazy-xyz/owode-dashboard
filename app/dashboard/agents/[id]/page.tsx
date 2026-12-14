'use client'
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { ArrowLeft, ChevronLeft, ChevronRight, ChevronDown, Phone, MapPinOff, Footprints, Users, Receipt, Landmark, CircleCheck, ArrowRightLeft, Power, PencilLine, Banknote, HandCoins } from 'lucide-react'
import {
  field, AgentDay, AgentDetail, OverviewAgent, Handover,
  naira, lagosDay, shiftDay, clock, dateAndTime, shortDate, longDay, hoursText, mapLink, problem,
} from '../../../../lib/field'
import { Pill, Avatar, Modal, ErrorBox, Empty, Spinner, Photo, Btn } from '../../../../components/field/ui'
import { PageHeader, HeaderButton } from '../../../../components/shell/PageHeader'
import { HandinsTab } from '../../../../components/field/HandIns'

const DayMap = dynamic(() => import('../../../../components/field/DayMap'), {
  ssr: false,
  loading: () => <div className="h-[260px] w-full animate-pulse bg-gray-100" />,
})
const GoogleDayMap = dynamic(() => import('../../../../components/field/GoogleDayMap'), {
  ssr: false,
  loading: () => <div className="h-[260px] w-full animate-pulse bg-gray-100" />,
})
type MapKeys = { google: string | null; arcgis: string | null; googleFailed: boolean }

const okDate = (v: string | null) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null)
const FREQ: Record<string, string> = { daily: 'daily', weekly: 'weekly', monthly: 'monthly' }

export default function AgentPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <AgentView />
    </Suspense>
  )
}

function AgentView() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const sp = useSearchParams()
  const today = lagosDay()
  const date = okDate(sp.get('date')) && okDate(sp.get('date'))! <= today ? okDate(sp.get('date'))! : today
  const isToday = date === today

  const dayKey = `${id}|${date}`
  const [tick, setTick] = useState(0)
  const [detailState, setDetailState] = useState<{ data: AgentDetail | null; err: string }>({ data: null, err: '' })
  const [dayState, setDayState] = useState<{ key: string; data: AgentDay | null; err: string; at: number }>({ key: '', data: null, err: '', at: 0 })
  const [focusState, setFocusState] = useState<{ key: string; i: number | null }>({ key: '', i: null })
  const [moving, setMoving] = useState<AgentDetail['savers'][number] | null>(null)
  const [switching, setSwitching] = useState(false)
  const [toast, setToast] = useState('')
  const [allPayments, setAllPayments] = useState(false)
  const [mapKeys, setMapKeys] = useState<MapKeys>({ google: null, arcgis: null, googleFailed: false })
  const [showSavers, setShowSavers] = useState(false)
  // Cash still with this agent and hand-ins waiting for an admin, from the field overview.
  const [money, setMoney] = useState<{ agent: OverviewAgent | null; handovers: Handover[]; loaded: boolean }>({ agent: null, handovers: [], loaded: false })

  // Map keys come from the OWODE server. Google Maps when its key is set and accepted;
  // otherwise the plain street map, so the page never goes blank.
  useEffect(() => {
    let live = true
    field.mapConfig()
      .then((c) => live && setMapKeys((k) => ({ ...k, google: c.googleMapsKey ?? null, arcgis: c.arcgisKey ?? null })))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [])
  const onGoogleFail = useCallback(() => setMapKeys((k) => ({ ...k, googleFailed: true })), [])

  useEffect(() => {
    let live = true
    field.overview()
      .then((o) => live && setMoney({ agent: o.agents.find((a) => a.id === id) ?? null, handovers: o.handovers.filter((h) => h.agentId === id), loaded: true }))
      .catch(() => live && setMoney((m) => ({ ...m, loaded: true })))
    return () => {
      live = false
    }
  }, [id, tick])

  useEffect(() => {
    let live = true
    field.agent(id)
      .then((data) => live && setDetailState({ data, err: '' }))
      .catch((e) => live && setDetailState((s) => ({ data: s.data, err: problem(e, 'Could not load this agent') })))
    return () => {
      live = false
    }
  }, [id, tick])

  useEffect(() => {
    let live = true
    const key = `${id}|${date}`
    const load = () =>
      field.agentDay(id, date)
        .then((data) => live && setDayState({ key, data, err: '', at: Date.now() }))
        .catch((e) => live && setDayState((s) => ({ key, data: s.key === key ? s.data : null, err: problem(e, 'Could not load the day'), at: Date.now() })))
    load()
    const t = isToday ? setInterval(load, 60_000) : undefined
    return () => {
      live = false
      if (t) clearInterval(t)
    }
  }, [id, date, isToday])

  const detail = detailState.data
  const detailErr = detailState.err
  const day = dayState.key === dayKey ? dayState.data : null
  const dayErr = dayState.key === dayKey ? dayState.err : ''
  const focus = focusState.key === dayKey ? focusState.i : null
  const setFocus = (i: number) => setFocusState({ key: dayKey, i })

  const goDate = (d: string) => router.replace(`/dashboard/agents/${id}${d === today ? '' : `?date=${d}`}`, { scroll: false })

  const name = detail?.agent.fullName ?? day?.agent.name ?? ''
  const phone = detail?.agent.phone ?? day?.agent.phone ?? ''

  if (detailErr && !day) return <ErrorBox>{detailErr}</ErrorBox>

  return (
    <div>
      <PageHeader
        title={name || '…'}
        note={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Link href={`/dashboard/agents${isToday ? '' : `?date=${date}`}`} className="inline-flex items-center gap-1 font-semibold text-white hover:underline">
              <ArrowLeft size={14} aria-hidden="true" /> Field agents
            </Link>
            {phone && (
              <a href={`tel:${phone}`} className="inline-flex items-center gap-1.5 hover:text-white">
                <Phone size={13} aria-hidden="true" /> {phone}
              </a>
            )}
            {detail && <span>{detail.savers.filter((s) => s.isActive).length} savers</span>}
            {detail && !detail.agent.isActive && <span className="font-semibold text-white">Switched off</span>}
          </span>
        }
        actions={
          <>
            <button aria-label="Day before" onClick={() => goDate(shiftDay(date, -1))} className="flex h-[42px] w-[42px] items-center justify-center rounded-md border border-white/25 text-white hover:bg-white/10">
              <ChevronLeft size={18} />
            </button>
            <input type="date" value={date} max={today} onChange={(e) => e.target.value && goDate(e.target.value)} aria-label="Pick a day" className="h-[42px] rounded-md border border-white/25 bg-white/[0.08] px-3 text-sm font-semibold text-white [color-scheme:dark]" />
            <button aria-label="Day after" disabled={isToday} onClick={() => goDate(shiftDay(date, 1))} className="flex h-[42px] w-[42px] items-center justify-center rounded-md border border-white/25 text-white hover:bg-white/10 disabled:opacity-40">
              <ChevronRight size={18} />
            </button>
            {!isToday && <HeaderButton kind="solid" onClick={() => goDate(today)}>Today</HeaderButton>}
            {detail && (
              <HeaderButton onClick={() => setSwitching(true)}>
                <Power size={16} aria-hidden="true" /> {detail.agent.isActive ? 'Switch off' : 'Switch on'}
              </HeaderButton>
            )}
          </>
        }
      />

      <CashPanel
        first={(name || 'Agent').replace(/^agent\s+/i, '').split(' ')[0]}
        money={money}
        onDone={(m) => {
          setToast(m)
          setTimeout(() => setToast(''), 4000)
          setTick((t) => t + 1)
          window.dispatchEvent(new Event('owode:badges'))
        }}
      />

      <h2 className="text-lg font-bold text-blue-900 mb-3">{isToday ? 'Today, ' : ''}{longDay(date)}</h2>
      {day && <PaidList day={day} isToday={isToday} />}
      {dayErr && <ErrorBox>{dayErr}</ErrorBox>}
      {!day && !dayErr && <Spinner label="Loading the day…" />}
      {day && <DaySection day={day} isToday={isToday} focus={focus} onFocus={setFocus} asOf={dayState.at} mapKeys={mapKeys} onGoogleFail={onGoogleFail} />}

      {detail && (
        <>
          <section className="mb-8">
            <button
              onClick={() => setShowSavers((v) => !v)}
              aria-expanded={showSavers}
              className="flex w-full items-center gap-3 rounded-2xl bg-white px-5 py-4 text-left ring-1 ring-gray-100 shadow-sm hover:bg-blue-50/50"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-900"><Users size={18} /></span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold text-blue-900">{(name || 'Agent').replace(/^agent\s+/i, '').split(' ')[0]}&apos;s contributors</span>
                <span className="block text-xs text-gray-500">{detail.savers.filter((s) => s.isActive).length} contributors · balances, plans and moving a contributor</span>
              </span>
              <span className="text-sm font-semibold text-blue-800">{showSavers ? 'Hide' : 'View all'}</span>
              <ChevronDown size={18} className={`text-blue-800 transition-transform ${showSavers ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>
            {showSavers && (
              <div className="mt-3 bg-white rounded-2xl ring-1 ring-gray-100 shadow-sm overflow-hidden">
                <p className="px-5 pt-3 text-xs text-gray-400">Balances are from the agent’s records. They never touch OWODE Alajo wallets.</p>
                <SaversTable detail={detail} onMove={setMoving} />
              </div>
            )}
          </section>

          <Section icon={<Receipt size={18} />} title="Recent payments" note="The last 60 this agent recorded.">
            {detail.collections.length === 0 ? (
              <Empty icon={<Receipt size={20} />} title="No payments recorded yet" />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs text-gray-500 bg-gray-50/70">
                        <th className="px-5 py-3 font-semibold">When</th>
                        <th className="px-4 py-3 font-semibold">Saver</th>
                        <th className="px-4 py-3 font-semibold text-right">Amount</th>
                        <th className="px-4 py-3 font-semibold">How</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                        <th className="px-4 py-3 font-semibold">Handed in</th>
                        <th className="px-4 py-3 font-semibold">Where</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {(allPayments ? detail.collections : detail.collections.slice(0, 12)).map((c) => {
                        const where = mapLink(c.latitude, c.longitude)
                        return (
                          <tr key={c.id}>
                            <td className="px-5 py-3 text-gray-700 whitespace-nowrap">{dateAndTime(c.at)}<span className="block text-xs font-mono text-gray-400">{c.reference}</span></td>
                            <td className="px-4 py-3 font-medium text-gray-900">{c.saver}</td>
                            <td className="px-4 py-3 text-right font-semibold tabular-nums">{naira(c.amount)}</td>
                            <td className="px-4 py-3 text-gray-700">{c.method === 'bank_transfer' ? 'Bank transfer' : c.method === 'card' ? 'Paper card' : 'Cash'}</td>
                            <td className="px-4 py-3">
                              {c.status === 'DISPUTED' ? <Pill tone="red">Disputed</Pill> : c.status === 'VOIDED' ? <Pill tone="grey">Voided</Pill> : <Pill tone="green">Recorded</Pill>}
                            </td>
                            <td className="px-4 py-3 text-gray-700">{c.method !== 'cash' ? <span className="text-gray-400">Not cash</span> : c.handedIn ? 'Yes' : <span className="font-semibold text-amber-700">Still with agent</span>}</td>
                            <td className="px-4 py-3">{where ? <a href={where} target="_blank" rel="noreferrer" className="text-blue-800 font-semibold hover:underline">Map</a> : <span className="text-gray-400">—</span>}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
                {detail.collections.length > 12 && (
                  <button onClick={() => setAllPayments((v) => !v)} className="w-full py-3 text-sm font-semibold text-blue-800 hover:bg-blue-50 border-t border-gray-100">
                    {allPayments ? 'Show fewer' : `Show all ${detail.collections.length}`}
                  </button>
                )}
              </>
            )}
          </Section>

          {!!detail.fixes?.length && (
            <Section icon={<PencilLine size={18} />} title="Names and phones fixed" note="Corrections this agent made to their savers. The old value is kept here.">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-gray-500 bg-gray-50/70">
                      <th className="px-5 py-3 font-semibold">When</th>
                      <th className="px-4 py-3 font-semibold">What</th>
                      <th className="px-4 py-3 font-semibold">Was</th>
                      <th className="px-4 py-3 font-semibold">Now</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {detail.fixes.map((f, i) => (
                      <tr key={i}>
                        <td className="px-5 py-3 whitespace-nowrap text-gray-700">{dateAndTime(f.at)}</td>
                        <td className="px-4 py-3 text-gray-700">{f.field === 'phone' ? 'Phone added' : 'Name'}</td>
                        <td className="px-4 py-3 text-gray-500">{f.oldValue || <span className="text-gray-400">None</span>}</td>
                        <td className="px-4 py-3 font-medium text-gray-900">{f.newValue}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Section>
          )}

          <Section icon={<Landmark size={18} />} title="Hand-ins" note="Cash this agent paid into OWODE's bank account.">
            {detail.handovers.length === 0 ? (
              <Empty icon={<Landmark size={20} />} title="No hand-ins yet" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-gray-500 bg-gray-50/70">
                      <th className="px-5 py-3 font-semibold">Sent</th>
                      <th className="px-4 py-3 font-semibold text-right">Should be</th>
                      <th className="px-4 py-3 font-semibold text-right">Paid in</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {detail.handovers.map((h) => (
                      <tr key={h.id}>
                        <td className="px-5 py-3 whitespace-nowrap text-gray-700">{dateAndTime(h.createdAt)}<span className="block text-xs font-mono text-gray-400">{h.reference}</span></td>
                        <td className="px-4 py-3 text-right tabular-nums">{naira(h.expectedAmount)}</td>
                        <td className={`px-4 py-3 text-right font-semibold tabular-nums ${h.declaredAmount < h.expectedAmount ? 'text-red-600' : ''}`}>{naira(h.declaredAmount)}</td>
                        <td className="px-4 py-3">
                          {h.status === 'CONFIRMED' ? <Pill tone="green">Confirmed</Pill> : h.status === 'REJECTED' ? <Pill tone="red">Rejected</Pill> : (
                            <Link href="/dashboard/agents?tab=handins"><Pill tone="amber">Waiting for you</Pill></Link>
                          )}
                        </td>
                        <td className="px-4 py-3 text-gray-600">{h.reviewNote || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Section>
        </>
      )}

      {moving && detail && (
        <MoveSaver
          saver={moving}
          fromId={detail.agent.id}
          fromName={detail.agent.fullName}
          onClose={() => setMoving(null)}
          onMoved={(m) => {
            setMoving(null)
            setToast(m)
            setTimeout(() => setToast(''), 3500)
            setTick((t) => t + 1)
          }}
        />
      )}
      {switching && detail && (
        <SwitchAgent
          detail={detail}
          onClose={() => setSwitching(false)}
          onDone={(m) => {
            setSwitching(false)
            setToast(m)
            setTimeout(() => setToast(''), 5000)
            setTick((t) => t + 1)
            window.dispatchEvent(new Event('owode:badges'))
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

// ---------------- The day: map, selfie, timeline ----------------
function DaySection({ day, isToday, focus, onFocus, asOf, mapKeys, onGoogleFail }: { day: AgentDay; isToday: boolean; focus: number | null; onFocus: (i: number) => void; asOf: number; mapKeys: MapKeys; onGoogleFail: () => void }) {
  const sh = day.shift
  const payments = day.stops.filter((s) => s.kind === 'payment' && s.status !== 'VOIDED')
  const collected = payments.reduce((t, s) => t + (s.amount || 0), 0)
  const visits = day.stops.filter((s) => s.kind === 'no_payment').length
  const hasPlaces = !!(sh?.start || sh?.end || day.trail.length || day.stops.some((s) => s.latitude != null))

  const hours = useMemo(() => {
    if (!sh) return 0
    const lastSeen = [day.trail.at(-1)?.at, day.stops.at(-1)?.at].filter(Boolean).map((v) => new Date(v as string).getTime())
    const until = sh.endedAt ? new Date(sh.endedAt).getTime() : isToday ? asOf : lastSeen.length ? Math.max(...lastSeen) : new Date(sh.startedAt).getTime()
    return Math.max(0, (until - new Date(sh.startedAt).getTime()) / 3_600_000)
  }, [sh, day, isToday, asOf])

  if (!sh && day.stops.length === 0)
    return (
      <div className="bg-white rounded-2xl ring-1 ring-gray-100 shadow-sm mb-10">
        <Empty icon={<Footprints size={20} />} title={isToday ? `${day.agent.name} has not started today` : `${day.agent.name} did not work this day`}>
          {isToday ? 'When they tap “Start my day” in Owodeexpress, their selfie, start point and trail show here.' : 'No start, no payments and no visits were recorded.'}
        </Empty>
      </div>
    )

  const status = !sh
    ? { tone: 'amber' as const, text: 'Worked without starting the day' }
    : sh.endedAt
      ? { tone: 'navy' as const, text: `Ended ${clock(sh.endedAt)}` }
      : isToday
        ? { tone: 'green' as const, text: 'Working now', live: true }
        : { tone: 'amber' as const, text: 'Did not end the day' }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start mb-10">
      <div className="bg-white rounded-2xl ring-1 ring-gray-100 shadow-sm overflow-hidden isolate">
        {hasPlaces ? (
          mapKeys.google && !mapKeys.googleFailed ? (
            <GoogleDayMap data={day} focus={focus} apiKey={mapKeys.google} onFail={onGoogleFail} className="h-[260px] w-full" />
          ) : (
            <DayMap data={day} focus={focus} arcgisKey={mapKeys.arcgis} className="h-[260px] w-full" />
          )
        ) : (
          <div className="h-[260px] flex items-center justify-center">
            <Empty icon={<MapPinOff size={20} />} title="No locations for this day">The phone did not share a location. Location may have been switched off.</Empty>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-3 border-t border-gray-100 text-xs text-gray-600">
          <Legend swatch={<span className="h-4 w-4 rounded-full bg-emerald-600 text-white text-[9px] font-bold flex items-center justify-center">S</span>}>Start</Legend>
          <Legend swatch={<span className="h-4 w-4 rounded-full bg-amber-500" />}>Payment</Legend>
          <Legend swatch={<span className="h-4 w-4 rounded-full bg-slate-200 ring-1 ring-slate-300" />}>No payment</Legend>
          <Legend swatch={<span className="h-4 w-4 rounded-full bg-red-100 ring-2 ring-red-600" />}>Disputed</Legend>
          <Legend swatch={<span className="h-4 w-4 rounded bg-blue-950 text-amber-400 text-[9px] font-bold flex items-center justify-center">E</span>}>End</Legend>
          <Legend swatch={<span className="h-1 w-6 rounded bg-blue-900" />}>Trail</Legend>
          {mapKeys.google && mapKeys.googleFailed && (
            <span className="font-semibold text-red-600">Google Maps refused the key, so this is the street map. Check the key’s website and billing settings.</span>
          )}
          <span className="ml-auto text-gray-400">
            {day.trail.length ? `${day.trail.length} trail points` : sh ? 'No trail recorded' : ''}
            {isToday && sh?.trackingOn && !sh.endedAt ? ' · recording' : ''}
          </span>
        </div>
      </div>

      <div className="space-y-5">
        <div className="bg-white rounded-2xl ring-1 ring-gray-100 shadow-sm overflow-hidden">
          {sh?.hasSelfie ? (
            <div className="relative">
              <Photo key={sh.id} load={() => field.selfie(sh.id)} alt={`${day.agent.name}'s start-of-day selfie`} className="h-64 w-full" />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-blue-950/90 to-transparent px-4 pt-10 pb-3 text-white">
                <p className="text-xs text-white/70">Selfie at start</p>
                <p className="font-semibold">{clock(sh.startedAt)}{sh.start?.accuracy ? <span className="font-normal text-white/70"> · within {Math.round(sh.start.accuracy)} m</span> : null}</p>
              </div>
            </div>
          ) : null}
          <div className="p-5">
            <Pill tone={status.tone} live={'live' in status ? status.live : false}>{status.text}</Pill>
            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <Fact k="Started" v={sh ? clock(sh.startedAt) : '—'} />
              <Fact k="Ended" v={sh?.endedAt ? clock(sh.endedAt) : sh ? (isToday ? 'Still working' : 'Never') : '—'} warn={!!sh && !sh.endedAt && !isToday} />
              <Fact k="Time out" v={sh ? hoursText(Math.round(hours * 10) / 10) : '—'} />
              <Fact k="Walked" v={day.trail.length > 1 ? `${day.distanceKm} km` : '—'} />
              <Fact k="Collected" v={naira(collected)} />
              <Fact k="Payments" v={`${payments.length}${visits ? ` · ${visits} no pay` : ''}`} />
            </dl>
          </div>
        </div>

        <div className="bg-white rounded-2xl ring-1 ring-gray-100 shadow-sm">
          <p className="px-5 pt-4 pb-2 text-sm font-bold text-blue-900">Timeline</p>
          <ol className="max-h-80 overflow-y-auto px-3 pb-3">
            {sh && <TimelineRow time={clock(sh.startedAt)} mark={<span className="h-6 w-6 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center">S</span>}>Started the day</TimelineRow>}
            {day.stops.map((s, i) => (
              <li key={i}>
                <button
                  onClick={() => onFocus(i)}
                  disabled={s.latitude == null}
                  className={`w-full flex items-start gap-3 rounded-xl px-2 py-2 text-left hover:bg-blue-50 disabled:hover:bg-transparent ${focus === i ? 'bg-blue-50' : ''}`}
                >
                  <span className={`mt-0.5 h-6 w-6 shrink-0 rounded-full text-[11px] font-bold flex items-center justify-center ${
                    s.kind === 'no_payment' ? 'bg-slate-200 text-slate-700' : s.status === 'DISPUTED' || s.status === 'VOIDED' ? 'bg-red-100 text-red-700 ring-2 ring-red-600' : 'bg-amber-500 text-blue-950'
                  }`}>{i + 1}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm text-gray-900">
                      {s.kind === 'payment' ? <><b className="tabular-nums">{naira(s.amount)}</b> from {s.saver}</> : <>No payment · {s.saver}</>}
                    </span>
                    <span className="block text-xs text-gray-500">
                      {clock(s.at)}
                      {s.kind === 'no_payment' && s.reason ? ` · ${s.reason}` : ''}
                      {s.status === 'DISPUTED' ? ' · disputed' : s.status === 'VOIDED' ? ' · voided' : ''}
                      {s.latitude == null ? ' · no location' : ''}
                    </span>
                  </span>
                </button>
              </li>
            ))}
            {sh?.endedAt && <TimelineRow time={clock(sh.endedAt)} mark={<span className="h-6 w-6 rounded-md bg-blue-950 text-amber-400 text-[10px] font-bold flex items-center justify-center">E</span>}>Ended the day</TimelineRow>}
            {sh && !sh.endedAt && !isToday && <TimelineRow time="" mark={<span className="block h-6 w-6 rounded-full bg-amber-100 ring-2 ring-amber-500" />}><span className="text-amber-700 font-semibold">Never tapped “End my day”</span></TimelineRow>}
          </ol>
        </div>
      </div>
    </div>
  )
}

// ---------------- Cash with the agent, and hand-ins to approve ----------------
function CashPanel({ first, money, onDone }: { first: string; money: { agent: OverviewAgent | null; handovers: Handover[]; loaded: boolean }; onDone: (m: string) => void }) {
  if (!money.loaded) return null
  const cash = money.agent?.cashInHand ?? 0
  const waiting = money.handovers
  const sent = waiting.reduce((t, h) => t + h.declaredAmount, 0)
  return (
    <div className="mb-8 space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className={`rounded-2xl p-5 ring-1 shadow-sm ${cash > 0 ? 'bg-amber-50 ring-amber-200' : 'bg-white ring-gray-100'}`}>
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-gray-700"><Banknote size={17} aria-hidden="true" /> Cash with {first}</p>
          <p className={`mt-2 text-3xl font-bold tabular-nums ${cash > 0 ? 'text-amber-800' : 'text-gray-900'}`}>{naira(cash)}</p>
          <p className="mt-1 text-xs text-gray-500">
            {cash > 0
              ? `Collected in cash and not yet handed in${money.agent?.cashSince ? `, since ${dateAndTime(money.agent.cashSince)}` : ''}.`
              : 'Nothing to hand in right now.'}
          </p>
          {money.agent?.cashBlocked && (
            <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 ring-1 ring-red-200">
              Blocked from collecting more cash until {first} hands in (over ₦50,000 or held over 2 days). Bank transfers still work.
            </p>
          )}
        </div>
        <div className={`rounded-2xl p-5 ring-1 shadow-sm ${waiting.length ? 'bg-emerald-50 ring-emerald-200' : 'bg-white ring-gray-100'}`}>
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-gray-700"><HandCoins size={17} aria-hidden="true" /> Sent to OWODE, waiting for you</p>
          <p className={`mt-2 text-3xl font-bold tabular-nums ${waiting.length ? 'text-emerald-800' : 'text-gray-900'}`}>{naira(sent)}</p>
          <p className="mt-1 text-xs text-gray-500">
            {waiting.length ? `${waiting.length} hand-in${waiting.length === 1 ? '' : 's'} to check and confirm below.` : `${first} has no hand-in waiting.`}
          </p>
        </div>
      </div>
      {waiting.length > 0 && <HandinsTab list={waiting} onDone={onDone} />}
    </div>
  )
}

// ---------------- Who paid on the chosen day ----------------
function PaidList({ day, isToday }: { day: AgentDay; isToday: boolean }) {
  const paid = day.stops.filter((s) => s.kind === 'payment' && s.status !== 'VOIDED')
  const total = paid.reduce((t, s) => t + (s.amount || 0), 0)
  const people = new Set(paid.map((s) => s.saver)).size
  return (
    <div className="mb-6 bg-white rounded-2xl ring-1 ring-gray-100 shadow-sm overflow-hidden">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 pt-4 pb-3">
        <p className="font-bold text-blue-900">{isToday ? 'Paid today' : 'Paid this day'}</p>
        <p className="text-sm text-gray-600"><b className="tabular-nums text-gray-900">{naira(total)}</b> from {people} contributor{people === 1 ? '' : 's'}</p>
      </div>
      {paid.length === 0 ? (
        <p className="px-5 pb-5 text-sm text-gray-500">{isToday ? 'No one has paid yet today.' : 'No one paid this day.'}</p>
      ) : (
        <ul className="max-h-80 overflow-y-auto divide-y divide-gray-100 border-t border-gray-100">
          {paid.map((s, i) => (
            <li key={i} className="flex items-center gap-3 px-5 py-2.5 text-sm">
              <span className="w-12 shrink-0 text-xs tabular-nums text-gray-500">{clock(s.at)}</span>
              <span className="min-w-0 flex-1 truncate font-medium text-gray-900">{s.saver ?? 'Contributor'}</span>
              {s.status === 'DISPUTED' && <Pill tone="red">Disputed</Pill>}
              <span className="font-semibold tabular-nums text-gray-900">{naira(s.amount)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Legend({ swatch, children }: { swatch: React.ReactNode; children: React.ReactNode }) {
  return <span className="inline-flex items-center gap-1.5">{swatch}{children}</span>
}
function Fact({ k, v, warn }: { k: string; v: string; warn?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-gray-500">{k}</dt>
      <dd className={`font-semibold tabular-nums ${warn ? 'text-amber-700' : 'text-gray-900'}`}>{v}</dd>
    </div>
  )
}
function TimelineRow({ time, mark, children }: { time: string; mark: React.ReactNode; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3 px-2 py-2">
      <span className="mt-0.5 shrink-0">{mark}</span>
      <span>
        <span className="block text-sm text-gray-900">{children}</span>
        {time && <span className="block text-xs text-gray-500">{time}</span>}
      </span>
    </li>
  )
}

function Section({ icon, title, note, children }: { icon: React.ReactNode; title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="mb-8">
      <div className="flex items-end justify-between gap-4 mb-3">
        <h2 className="text-lg font-bold text-blue-900 inline-flex items-center gap-2">{icon}{title}</h2>
        {note && <p className="text-xs text-gray-400 text-right">{note}</p>}
      </div>
      <div className="bg-white rounded-2xl ring-1 ring-gray-100 shadow-sm overflow-hidden">{children}</div>
    </section>
  )
}

// ---------------- Savers ----------------
function SaversTable({ detail, onMove }: { detail: AgentDetail; onMove: (s: AgentDetail['savers'][number]) => void }) {
  if (!detail.savers.length) return <Empty icon={<Users size={20} />} title="No savers yet">The agent adds savers from Owodeexpress.</Empty>
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-gray-500 bg-gray-50/70">
            <th className="px-5 py-3 font-semibold">Saver</th>
            <th className="px-4 py-3 font-semibold">Plan</th>
            <th className="px-4 py-3 font-semibold">Area</th>
            <th className="px-4 py-3 font-semibold text-right">Balance</th>
            <th className="px-4 py-3 font-semibold">This cycle</th>
            <th className="px-4 py-3 font-semibold">Last paid</th>
            <th className="px-4 py-3" />
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {detail.savers.map((s) => (
            <tr key={s.id} className={s.isActive ? '' : 'opacity-50'}>
              <td className="px-5 py-3">
                <p className="font-semibold text-gray-900">{s.name}</p>
                <p className="text-xs text-gray-500">{s.phone || 'No phone yet'}</p>
              </td>
              <td className="px-4 py-3 text-gray-700 whitespace-nowrap">{naira(s.planAmount)} {FREQ[s.frequency] ?? s.frequency}</td>
              <td className="px-4 py-3 text-gray-700">{s.area || '—'}</td>
              <td className="px-4 py-3 text-right">
                <p className="font-semibold tabular-nums">{naira(s.balance)}</p>
                {s.disputed > 0 && <p className="text-xs font-semibold text-red-600">{naira(s.disputed)} disputed</p>}
                {s.openWithdrawal && <p className="text-xs font-semibold text-amber-700">withdrawal waiting</p>}
              </td>
              <td className="px-4 py-3">
                <div className="flex items-center gap-2">
                  <div className="h-1.5 w-20 rounded-full bg-gray-100 overflow-hidden">
                    <div className="h-full bg-amber-500" style={{ width: `${Math.min(100, (s.stampsThisCycle / 31) * 100)}%` }} />
                  </div>
                  <span className="text-xs tabular-nums text-gray-600">{s.stampsThisCycle}/31</span>
                </div>
                {s.cyclesCompleted > 0 && <p className="text-xs text-gray-400 mt-0.5">{s.cyclesCompleted} full cycle{s.cyclesCompleted === 1 ? '' : 's'}</p>}
              </td>
              <td className="px-4 py-3 text-gray-700 whitespace-nowrap">{s.lastPaidAt ? shortDate(s.lastPaidAt) : <span className="text-gray-400">Never</span>}</td>
              <td className="px-4 py-3 text-right">
                <button onClick={() => onMove(s)} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-50">
                  <ArrowRightLeft size={14} /> Move
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// Switch an agent off (left OWODE, lost their phone) or back on. Nothing is deleted.
function SwitchAgent({ detail, onClose, onDone }: { detail: AgentDetail; onClose: () => void; onDone: (m: string) => void }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const off = detail.agent.isActive
  const first = detail.agent.fullName.split(' ')[0]
  const savers = detail.savers.filter((s) => s.isActive).length
  const go = async () => {
    setBusy(true)
    setErr('')
    try {
      const r = await field.setAgentActive(detail.agent.id, !off)
      onDone(
        r.isActive
          ? `${first} is switched on and can sign in again`
          : `${first} is switched off.${r.cashInHand > 0 ? ` They still hold ${naira(r.cashInHand)} in cash — get it handed in.` : ''}${r.savers ? ` Move their ${r.savers} saver${r.savers === 1 ? '' : 's'} to another agent.` : ''}`,
      )
    } catch (e) {
      setErr(problem(e))
      setBusy(false)
    }
  }
  return (
    <Modal title={off ? `Switch off ${detail.agent.fullName}?` : `Switch ${detail.agent.fullName} back on?`} onClose={onClose}>
      <div className="space-y-4 text-sm text-gray-700">
        {off ? (
          <>
            <p>{first} won’t be able to sign in to Owodeexpress or record payments, visits or hand-ins until you switch them back on. App notifications to them stop.</p>
            <p>Nothing is deleted: their {savers} saver{savers === 1 ? '' : 's'}, payments and hand-ins stay as they are. Use <b>Move</b> on each saver to give them to another agent, and get any cash {first} holds handed in.</p>
          </>
        ) : (
          <p>{first} will be able to sign in and record payments again. Savers you moved away stay with their new agent.</p>
        )}
        {err && <ErrorBox>{err}</ErrorBox>}
        <div className="flex gap-3">
          <Btn kind="ghost" onClick={onClose}>Cancel</Btn>
          <div className="flex-1" />
          <Btn kind={off ? 'red' : 'primary'} busy={busy} onClick={go}>{off ? 'Switch off' : 'Switch on'}</Btn>
        </div>
      </div>
    </Modal>
  )
}

function MoveSaver({ saver, fromId, fromName, onClose, onMoved }: {
  saver: AgentDetail['savers'][number]; fromId: string; fromName: string; onClose: () => void; onMoved: (m: string) => void
}) {
  const [agents, setAgents] = useState<OverviewAgent[] | null>(null)
  const [to, setTo] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => {
    field.overview().then((o) => setAgents(o.agents.filter((a) => a.id !== fromId && a.isActive))).catch((e) => setErr(problem(e)))
  }, [fromId])
  const go = async () => {
    if (!to) return setErr('Pick the agent to move them to')
    setBusy(true)
    setErr('')
    try {
      const r = await field.moveSaver(saver.id, to)
      onMoved(`${saver.name} now saves with ${r.agent}`)
    } catch (e) {
      setErr(problem(e))
      setBusy(false)
    }
  }
  return (
    <Modal title={`Move ${saver.name ?? 'saver'}`} onClose={onClose}>
      <div className="space-y-4">
        <p className="text-sm text-gray-600">
          From now on the new agent visits {saver.name} and records their payments. Their savings of {naira(saver.balance)} and their history move with them.
        </p>
        {!agents && !err && <Spinner />}
        {agents && agents.length === 0 && <p className="text-sm text-gray-500">There is no other active agent to move them to. Add one first.</p>}
        {agents && agents.length > 0 && (
          <div className="space-y-2" role="radiogroup" aria-label="New agent">
            {agents.map((a) => (
              <label key={a.id} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 ring-1 cursor-pointer ${to === a.id ? 'ring-2 ring-blue-800 bg-blue-50' : 'ring-gray-200 hover:bg-gray-50'}`}>
                <input type="radio" name="to" value={a.id} checked={to === a.id} onChange={() => setTo(a.id)} className="sr-only" />
                <Avatar name={a.name} />
                <span className="flex-1">
                  <span className="block font-semibold text-gray-900">{a.name}</span>
                  <span className="block text-xs text-gray-500">{a.savers} savers · {a.phone}</span>
                </span>
              </label>
            ))}
          </div>
        )}
        <p className="text-xs text-gray-400">Moving from {fromName}. Cash {fromName.split(' ')[0]} already collected stays theirs to hand in.</p>
        {err && <ErrorBox>{err}</ErrorBox>}
        <div className="flex gap-3">
          <Btn kind="ghost" onClick={onClose}>Cancel</Btn>
          <div className="flex-1" />
          <Btn kind="primary" busy={busy} disabled={!to} onClick={go}>Move saver</Btn>
        </div>
      </div>
    </Modal>
  )
}
