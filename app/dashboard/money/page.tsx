'use client'
// Money check: is every naira contributors saved with agents still there? What OWODE owes them, less the cash
// agents are holding, is the least the bank account should hold. An admin types the bank balance to compare.
import { FormEvent, ReactNode, useEffect, useState } from 'react'
import Link from 'next/link'
import { ChevronRight, Loader2, RefreshCw } from 'lucide-react'
import { field, MoneyCheck, MoneyCheckRow, MoneyNow, naira, shortDate, clock, daysSince, problem } from '../../../lib/field'
import { Spinner } from '../../../components/field/ui'
import { PageHeader, HeaderButton } from '../../../components/shell/PageHeader'
import { serif } from '../../../lib/fonts'

const n = (v: number) => v.toLocaleString('en-NG')
const people = (v: number, one: string, many = one + 's') => `${n(v)} ${v === 1 ? one : many}`
const when = (v: string) => `${shortDate(v)} ${new Date(v).getFullYear()}, ${clock(v)}`
const agentName = (s: string) => s.replace(/^agent\s+/i, '').toLowerCase().replace(/(^|[\s'-])\p{L}/gu, (c) => c.toUpperCase())
// "1250000" shows as "1,250,000" while it is typed.
const withCommas = (v: string) => {
  const [whole, ...rest] = v.replace(/[^\d.]/g, '').split('.')
  const kobo = rest.join('').slice(0, 2)
  return whole.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+$)/g, ',') + (rest.length ? '.' + kobo : '')
}

export default function MoneyPage() {
  const [data, setData] = useState<MoneyCheck | null>(null)
  const [err, setErr] = useState('')
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let live = true
    field
      .money()
      .then((d) => {
        if (!live) return
        setData(d)
        setErr('')
      })
      .catch((e) => live && setErr(problem(e, 'Could not load the money check.')))
    return () => {
      live = false
    }
  }, [tick])

  return (
    <div>
      <PageHeader
        title="Money check"
        note="Is every naira contributors saved with agents still there?"
        actions={
          <HeaderButton onClick={() => setTick((t) => t + 1)}>
            <RefreshCw size={16} aria-hidden="true" /> Refresh
          </HeaderButton>
        }
      />
      {err && <p role="alert" className="mb-4 border-l-[3px] border-[#B42318] bg-[#FEF3F2] px-4 py-3 text-sm text-[#912018]">{err}</p>}
      {!data ? !err && <Spinner /> : <Check data={data} onSaved={setData} />}
    </div>
  )
}

function Check({ data, onSaved }: { data: MoneyCheck; onSaved: (d: MoneyCheck) => void }) {
  const { now, checks, ready } = data
  const last = checks[0]
  return (
    <div className="space-y-6">
      <div className="grid items-start gap-6 xl:grid-cols-[1.15fr_1fr]">
        <Panel>
          <Sum now={now} />
          <BankForm ready={ready} onSaved={onSaved} />
        </Panel>
        {last && (
          <div className="xl:row-span-2">
            <Result check={last} />
          </div>
        )}
        <FirstDo now={now} />
      </div>
      <ByAgent now={now} />
      {checks.length > 1 && <Past checks={checks} />}
      <p className="text-[13px] text-[#5E6A80]">Only contributors collected by field agents are counted. OWODE Alajo app wallets are separate.</p>
    </div>
  )
}

function Panel({ children }: { children: ReactNode }) {
  return <section className="overflow-hidden rounded-md border border-[#DDE3EC] bg-white">{children}</section>
}

function Line({ label, note, value, strong }: { label: string; note?: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-3">
      <dt className="min-w-0">
        <span className={strong ? 'font-semibold text-[#18233A]' : 'text-[#2B3648]'}>{label}</span>
        {note && <span className="mt-0.5 block text-[13px] text-[#5E6A80]">{note}</span>}
      </dt>
      <dd className={`${serif.className} shrink-0 tabular-nums ${strong ? 'text-[28px] leading-none font-medium text-[#0F1E3D] sm:text-[34px]' : 'text-[19px] text-[#18233A]'}`}>{value}</dd>
    </div>
  )
}

function Sum({ now }: { now: MoneyNow }) {
  return (
    <dl className="px-5 pt-3 pb-2 sm:px-6">
      <Line label="Owed to contributors" note={`${people(now.contributors, 'contributor')}, after OWODE's commission`} value={naira(now.owed)} />
      <div className="border-t border-[#EEF1F6]">
        <Line label="Cash agents are holding" note="Collected, not handed in yet" value={`− ${naira(now.withAgents)}`} />
      </div>
      <div className="border-t-2 border-[#1E3561]">
        <Line strong label="The bank should hold at least" value={naira(now.shouldBeInBank)} />
      </div>
    </dl>
  )
}

function BankForm({ ready, onSaved }: { ready: boolean; onSaved: (d: MoneyCheck) => void }) {
  const [bank, setBank] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy || !bank) return
    setBusy(true)
    setErr('')
    try {
      onSaved(await field.saveMoneyCheck(bank, note.trim() || undefined))
      setBank('')
      setNote('')
    } catch (e) {
      setErr(problem(e, 'Could not save the check.'))
    } finally {
      setBusy(false)
    }
  }
  const box = 'mt-1.5 h-11 w-full rounded-md border border-[#C9D2E0] bg-white px-3.5 text-[15px] text-[#18233A] outline-none placeholder:text-[#8A94A6] focus:border-[#1E3561] focus:ring-1 focus:ring-[#1E3561] disabled:bg-[#F5F7FB]'
  return (
    <form onSubmit={submit} className="border-t border-[#E3E8F0] bg-[#F8F9FC] px-5 py-5 sm:px-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-[13px] font-semibold text-[#2B3648]">
          Bank balance now (₦)
          <input value={bank} onChange={(e) => setBank(withCommas(e.target.value))} inputMode="decimal" autoComplete="off" placeholder="0" disabled={!ready} className={`${box} font-semibold tabular-nums`} />
        </label>
        <label className="text-[13px] font-semibold text-[#2B3648]">
          Note <span className="font-normal text-[#5E6A80]">(optional)</span>
          <input value={note} onChange={(e) => setNote(e.target.value.slice(0, 200))} placeholder="Which account" disabled={!ready} className={box} />
        </label>
      </div>
      <p className="mt-3 text-[13px] text-[#5E6A80]">Use only the account that keeps contributors&apos; money. If the company&apos;s own money is in it too, take that out of the figure first.</p>
      {!ready && <p className="mt-3 text-[13px] font-semibold text-[#912018]">Run the Money check SQL in Supabase to start saving checks.</p>}
      {err && <p role="alert" className="mt-3 text-[13px] font-semibold text-[#912018]">{err}</p>}
      <button type="submit" disabled={!ready || !bank || busy} className="mt-4 inline-flex h-11 items-center gap-2 rounded-md bg-[#1E3561] px-5 text-sm font-semibold text-white transition hover:bg-[#0F1E3D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3561] disabled:opacity-50">
        {busy && <Loader2 size={15} className="animate-spin" aria-hidden="true" />} Check the bank
      </button>
    </form>
  )
}

// The newest check, with its own saved figures.
function Result({ check: c }: { check: MoneyCheckRow }) {
  const missing = Math.max(0, -c.gap)
  const reasons = [
    { label: 'Agents paid in less than they collected', value: Math.min(missing, c.shortHandIns), note: 'Short hand-ins you confirmed. The agents still owe this.' },
    { label: 'Contributors paid more than they saved', value: Math.min(Math.max(0, missing - c.shortHandIns), c.overpaid), note: undefined },
  ].filter((r) => r.value > 0)
  const rest = Math.max(0, missing - c.shortHandIns - c.overpaid)
  return (
    <Panel>
      <div className={`border-l-4 px-5 py-5 sm:px-6 ${missing ? 'border-[#B42318]' : 'border-[#1B7F4B]'}`}>
        <p className="text-[13px] text-[#5E6A80]">Last check, {when(c.createdAt)}, by {c.createdByName}</p>
        <p className={`${serif.className} mt-2 text-[34px] leading-none font-medium tabular-nums ${missing ? 'text-[#B42318]' : 'text-[#1B7F4B]'}`}>{naira(Math.abs(c.gap))}</p>
        <p className="mt-2 font-semibold text-[#18233A]">{missing ? 'missing from the bank' : c.gap > 0 ? 'more than contributors are owed' : 'Exactly what contributors are owed'}</p>
        <p className="mt-1 text-sm text-[#5E6A80]">
          The bank held {naira(c.bankBalance)}{c.note ? ` (${c.note})` : ''}. It should have held at least {naira(c.shouldBeInBank)}.
        </p>
        {c.gap > 0 && <p className="mt-1 text-sm text-[#5E6A80]">OWODE&apos;s commission and any other money in the account are part of this.</p>}
        {c.noCard > 0 && (
          <p className="mt-3 border-t border-[#E3E8F0] pt-3 text-sm font-semibold text-[#912018]">
            Not final yet: {people(c.noCard, 'contributor')} had no paper card added, so OWODE may owe more than this.
          </p>
        )}
      </div>
      {missing > 0 && (
        <div className="border-t border-[#E3E8F0] px-5 pt-4 pb-2 sm:px-6">
          <h2 className="text-sm font-semibold text-[#18233A]">Where it went</h2>
          <dl className="mt-1 divide-y divide-[#EEF1F6] text-sm">
            {reasons.map((r) => <Reason key={r.label} {...r} />)}
            {rest > 0 && (
              <Reason
                label="Not explained by the app"
                note="Losses from before the app, contributors' money spent on running costs, or payouts made outside the app."
                value={rest}
              />
            )}
          </dl>
          {c.handInsWaiting > 0 && <p className="border-t border-[#EEF1F6] py-3 text-[13px] text-[#5E6A80]">{naira(c.handInsWaiting)} of hand-ins were still waiting for you. If that cash had not reached the bank yet, it is part of this.</p>}
        </div>
      )}
    </Panel>
  )
}

function Reason({ label, note, value }: { label: string; note?: string; value: number }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-3">
      <dt className="min-w-0 text-[#2B3648]">
        {label}
        {note && <span className="mt-0.5 block text-[13px] text-[#5E6A80]">{note}</span>}
      </dt>
      <dd className="shrink-0 font-semibold tabular-nums text-[#18233A]">{naira(value)}</dd>
    </div>
  )
}

// What would make the figures wrong today, each with the page that settles it.
function FirstDo({ now }: { now: MoneyNow }) {
  const list = [
    now.cards.none > 0 && {
      title: `${people(now.cards.none, 'contributor has', 'contributors have')} no paper card added`,
      note: 'If they saved before the app, OWODE owes more than this page shows. Their agent adds the card in Owodeexpress.',
    },
    now.cards.waiting > 0 && { href: '/dashboard/agents?tab=cards', title: `${people(now.cards.waiting, 'paper card')} to approve`, note: `${naira(now.cards.waitingTotal)} not counted until you approve.` },
    now.handIns.count > 0 && { href: '/dashboard/agents?tab=handins', title: `${people(now.handIns.count, 'hand-in')} to confirm`, note: `Should come to ${naira(now.handIns.expected)}; the agents say they paid in ${naira(now.handIns.declared)}.` },
    now.withdrawals.count > 0 && { href: '/dashboard/agents?tab=withdrawals', title: `${people(now.withdrawals.count, 'withdrawal')} to pay`, note: `${naira(now.withdrawals.payout)} still counted as owed until you mark it paid.` },
    now.disputed > 0 && { href: '/dashboard/agents?tab=disputes', title: 'Disputed payments to settle', note: `${naira(now.disputed)} counted as owed until you decide.` },
  ].filter(Boolean) as { href?: string; title: string; note: string }[]
  if (!list.length) return null
  return (
    <Panel>
      <h2 className={`${serif.className} px-5 pt-5 pb-1 text-[22px] font-medium sm:px-6`}>Settle these first</h2>
      <ul className="divide-y divide-[#EEF1F6]">
        {list.map((i) => {
          const body = (
            <>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-[#18233A]">{i.title}</span>
                <span className="mt-0.5 block text-[13px] text-[#5E6A80]">{i.note}</span>
              </span>
              {i.href && <ChevronRight size={18} className="shrink-0 text-[#8A94A6]" aria-hidden="true" />}
            </>
          )
          return (
            <li key={i.title}>
              {i.href ? <Link href={i.href} className="flex items-center gap-3 px-5 py-3.5 hover:bg-[#FAFBFD] sm:px-6">{body}</Link> : <div className="flex items-center gap-3 px-5 py-3.5 sm:px-6">{body}</div>}
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}

const TH = 'border-y border-[#E3E8F0] px-3 py-2.5 font-semibold'

function ByAgent({ now }: { now: MoneyNow }) {
  if (!now.agents.length) return null
  return (
    <Panel>
      <div className="px-5 pt-5 pb-3 sm:px-6">
        <h2 className={`${serif.className} text-[22px] font-medium`}>By agent</h2>
        <p className="mt-1 max-w-[70ch] text-[13px] text-[#5E6A80]">OWODE keeps 1 naira in every 31 collected. If an agent&apos;s pay is more than their last column, that round loses money.</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] border-collapse text-sm">
          <thead>
            <tr className="text-left text-xs text-[#5E6A80]">
              <th className={`${TH} pl-5 sm:pl-6`}>Agent</th>
              <th className={`${TH} text-right`}>Owed to contributors</th>
              <th className={`${TH} text-right`}>Cash with agent</th>
              <th className={`${TH} text-right`}>Short hand-ins</th>
              <th className={`${TH} text-right`}>Collected, 31 days</th>
              <th className={`${TH} pr-5 text-right sm:pr-6`}>OWODE&apos;s share</th>
            </tr>
          </thead>
          <tbody>
            {now.agents.map((a) => {
              const days = daysSince(a.cashSince)
              return (
                <tr key={a.id} className="border-b border-[#EEF1F6] align-top last:border-0">
                  <td className="py-3 pr-3 pl-5 sm:pl-6">
                    <Link href={`/dashboard/agents/${a.id}`} className="font-semibold text-[#18233A] hover:text-[#1E3561] hover:underline">{agentName(a.name)}</Link>
                    <span className="mt-0.5 block text-xs text-[#5E6A80]">
                      {people(a.contributors, 'contributor')}
                      {a.noCard > 0 && `, ${n(a.noCard)} no card`}
                      {a.noPhone > 0 && `, ${n(a.noPhone)} no phone`}
                    </span>
                  </td>
                  <Money v={a.owed} />
                  <Money v={a.cash} note={a.cash > 0 && days >= 1 ? `for ${people(days, 'day')}` : ''} warn={days >= 2 && a.cash > 0} />
                  <Money v={a.short} warn={a.short > 0} />
                  <Money v={a.collected} />
                  <Money v={Math.round(a.share)} last />
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="border-t border-[#E3E8F0] px-5 py-3 text-[13px] text-[#5E6A80] sm:px-6">
        OWODE&apos;s commission so far: {naira(now.commission.taken)} taken at withdrawals, {naira(now.commission.waiting)} to take when people withdraw.
      </p>
    </Panel>
  )
}

function Money({ v, note, warn, last }: { v: number; note?: string; warn?: boolean; last?: boolean }) {
  return (
    <td className={`${serif.className} py-3 pl-3 text-right text-[15px] whitespace-nowrap tabular-nums ${last ? 'pr-5 sm:pr-6' : 'pr-3'} ${warn ? 'text-[#B42318]' : v ? 'text-[#18233A]' : 'text-[#8A94A6]'}`}>
      {naira(v)}
      {note && <span className="mt-0.5 block font-sans text-xs">{note}</span>}
    </td>
  )
}

function Past({ checks }: { checks: MoneyCheckRow[] }) {
  return (
    <Panel>
      <h2 className={`${serif.className} px-5 pt-5 pb-3 text-[22px] font-medium sm:px-6`}>Past checks</h2>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] border-collapse text-sm">
          <thead>
            <tr className="text-left text-xs text-[#5E6A80]">
              <th className={`${TH} pl-5 sm:pl-6`}>When</th>
              <th className={`${TH} text-right`}>Bank held</th>
              <th className={`${TH} text-right`}>Should hold</th>
              <th className={`${TH} text-right`}>Difference</th>
              <th className={`${TH} pr-5 sm:pr-6`}>Checked by</th>
            </tr>
          </thead>
          <tbody>
            {checks.map((c) => (
              <tr key={c.id} className="border-b border-[#EEF1F6] last:border-0">
                <td className="py-3 pr-3 pl-5 whitespace-nowrap text-[#2B3648] sm:pl-6">{when(c.createdAt)}</td>
                <Money v={c.bankBalance} />
                <Money v={c.shouldBeInBank} />
                <td className={`${serif.className} px-3 py-3 text-right text-[15px] whitespace-nowrap tabular-nums ${c.gap < 0 ? 'text-[#B42318]' : 'text-[#1B7F4B]'}`}>{c.gap < 0 ? `${naira(-c.gap)} missing` : c.gap > 0 ? `${naira(c.gap)} over` : 'Exact'}</td>
                <td className="py-3 pr-5 pl-3 text-[#2B3648] sm:pr-6">{c.createdByName}{c.note && <span className="block text-xs text-[#5E6A80]">{c.note}</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  )
}
