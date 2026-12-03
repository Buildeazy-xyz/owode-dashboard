'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronRight, RefreshCw } from 'lucide-react'
import { adminAPI } from '../../lib/api'
import { field, Overview as FieldOverview, DayBoard, naira, lagosDay, clock, shortDate } from '../../lib/field'
import { serif } from '../../lib/fonts'
import { PageHeader, HeaderButton, HeaderSearch } from '../../components/shell/PageHeader'

type Tx = {
  id: string; type: 'CREDIT' | 'DEBIT'; amount: number; description: string; reference: string
  status: 'PENDING' | 'SUCCESS' | 'FAILED'; createdAt: string; wallet?: { user?: { fullName?: string } }
}
type Stats = {
  totalUsers: number; totalAgents: number; totalGroups: number; activeGroups: number; guaranteedGroups: number
  verifiedUsers: number; activeDefaults: number; totalDefaults: number; totalBalance: number; totalSaved: number
  totalTransactions: number; recentTransactions: Tx[]; dailyFlow?: { day: string; credit: number; debit: number }[]
}
type Data = { stats: Stats | null; kyc: number | null; approvals: number | null; field: FieldOverview | null; day: DayBoard | null; at: number }

const n = (v: number | null | undefined) => (Number(v) || 0).toLocaleString('en-NG')

export default function OverviewPage() {
  const router = useRouter()
  const [data, setData] = useState<Data | null>(null)
  const [failed, setFailed] = useState(false)
  const [tick, setTick] = useState(0)
  const [q, setQ] = useState('')

  useEffect(() => {
    let live = true
    const load = () =>
      Promise.allSettled([adminAPI.getStats(), adminAPI.getKYCPending(), adminAPI.getPendingAjo(), field.overview(), field.day(lagosDay())]).then(
        ([s, k, a, f, d]) => {
          if (!live) return
          const val = <T,>(r: PromiseSettledResult<T>) => (r.status === 'fulfilled' ? r.value : null)
          const stats = val(s)?.data?.data ?? null
          setFailed(!stats)
          setData({
            stats,
            kyc: val(k) ? (val(k)!.data?.data || []).length : null,
            approvals: val(a) ? (val(a)!.data?.data || []).length : null,
            field: val(f),
            day: val(d),
            at: Date.now(),
          })
        },
      )
    load()
    const t = setInterval(load, 30_000)
    return () => {
      live = false
      clearInterval(t)
    }
  }, [tick])

  const st = data?.stats
  const fo = data?.field
  const when = data
    ? `${new Date(data.at).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Lagos' })} · updated ${clock(new Date(data.at))}`
    : 'Loading…'
  const search = () => q.trim() && router.push(`/dashboard/users?q=${encodeURIComponent(q.trim())}`)

  return (
    <div>
      <PageHeader
        overlap
        title="Overview"
        note={when}
        actions={
          <>
            <HeaderSearch value={q} onChange={setQ} onSubmit={search} placeholder="Find a member by name or phone" />
            <HeaderButton onClick={() => setTick((t) => t + 1)}>
              <RefreshCw size={16} aria-hidden="true" /> Refresh
            </HeaderButton>
          </>
        }
      />

      <div className="relative -mt-[92px] space-y-6">
        <section aria-label="Money at a glance" className="grid grid-cols-1 overflow-hidden rounded-md border border-[#DDE3EC] bg-white shadow-[0_18px_40px_-24px_rgba(15,30,61,0.45)] sm:grid-cols-2 xl:grid-cols-4">
          <Figure label="Money in wallets" value={st ? naira(st.totalBalance) : '—'} note={st ? `Across ${n(st.totalUsers)} members` : ''} />
          <Figure label="Total saved" value={st ? naira(st.totalSaved) : '—'} note={st ? `${n(st.activeGroups)} of ${n(st.totalGroups)} Àjọ groups running` : ''} />
          <Figure label="Members" value={st ? n(st.totalUsers) : '—'} note={st ? `${n(st.verifiedUsers)} verified${st.totalUsers ? `, ${Math.round((st.verifiedUsers / st.totalUsers) * 100)}%` : ''}` : ''} />
          <Figure label="Active defaults" value={st ? n(st.activeDefaults) : '—'} note={st ? `${n(st.totalDefaults)} defaults recorded in all` : ''} warn={!!st?.activeDefaults} last />
        </section>

        {failed && (
          <p role="alert" className="border-l-[3px] border-[#B42318] bg-[#FEF3F2] px-4 py-3 text-sm text-[#912018]">
            Could not load the platform figures. Check your connection, then press Refresh.
          </p>
        )}

        <div className="grid items-start gap-6 xl:grid-cols-3">
          <Panel className="xl:col-span-2">
            <MoneyMoving flow={st?.dailyFlow} loading={!data} />
          </Panel>

          <Panel className="pb-2">
            <h2 className={`${serif.className} px-6 pt-5 pb-2.5 text-[22px] font-medium`}>Waiting for you</h2>
            <QueueRow href="/dashboard/kyc" label="KYC to review" note="Members waiting to be verified" count={data?.kyc} />
            <QueueRow href="/dashboard/ajo-approvals" label="Àjọ groups to approve" note="New groups asking to start" count={data?.approvals} />
            <QueueRow
              href="/dashboard/agents?tab=handins"
              label="Cash hand-ins to confirm"
              note={fo?.handovers.length ? `${naira(fo.handovers.reduce((t, h) => t + h.declaredAmount, 0))} paid into the bank` : 'Agents paying in cash'}
              count={fo ? fo.totals.handInsWaiting : null}
            />
            <QueueRow
              href="/dashboard/agents?tab=withdrawals"
              label="Withdrawals to pay"
              note={fo?.withdrawals.length ? `${naira(fo.withdrawals.reduce((t, w) => t + w.payout, 0))} to send` : 'Savers asking for their money'}
              count={fo ? fo.totals.withdrawalsWaiting : null}
            />
            <QueueRow href="/dashboard/agents?tab=disputes" label="Disputes" note="A saver says a payment is wrong" count={fo ? fo.totals.disputes : null} urgent />
            <QueueRow href="/dashboard/recovery" label="Active defaults" note="Members behind on their Àjọ" count={st ? st.activeDefaults : null} urgent />
          </Panel>

          <Panel className="pb-1 xl:col-span-2">
            <div className="flex items-baseline justify-between px-6 pt-5 pb-3">
              <h2 className={`${serif.className} text-[22px] font-medium`}>Recent transactions</h2>
              <Link href="/dashboard/transactions" className="text-sm font-semibold text-[#1E3561] hover:text-[#0F1E3D]">See all</Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-sm">
                <thead>
                  <tr className="text-left text-xs text-[#5E6A80]">
                    <th className="border-y border-[#E3E8F0] px-6 py-2.5 font-semibold">Member</th>
                    <th className="border-y border-[#E3E8F0] px-3 py-2.5 font-semibold">What</th>
                    <th className="border-y border-[#E3E8F0] px-3 py-2.5 text-right font-semibold">Amount</th>
                    <th className="border-y border-[#E3E8F0] px-3 py-2.5 font-semibold">Reference</th>
                    <th className="border-y border-[#E3E8F0] px-3 py-2.5 font-semibold">Status</th>
                    <th className="border-y border-[#E3E8F0] py-2.5 pr-6 pl-3 text-right font-semibold">When</th>
                  </tr>
                </thead>
                <tbody>
                  {(st?.recentTransactions || []).map((t) => (
                    <tr key={t.id} className="border-b border-[#EEF1F6] last:border-0">
                      <td className="px-6 py-3 font-semibold whitespace-nowrap">{t.wallet?.user?.fullName || '—'}</td>
                      <td className="max-w-[200px] truncate px-3 py-3 text-[#2B3648]" title={t.description}>{t.description}</td>
                      <td className={`${serif.className} px-3 py-3 text-right text-[15px] whitespace-nowrap tabular-nums ${t.type === 'CREDIT' ? 'text-[#0F7A4D]' : ''}`}>
                        {t.type === 'CREDIT' ? '+' : '−'}{naira(t.amount)}
                      </td>
                      <td className="px-3 py-3 text-[13px] whitespace-nowrap text-[#5E6A80]">{t.reference}</td>
                      <td className="px-3 py-3 text-[13px] font-semibold">
                        {t.status === 'SUCCESS' ? <span className="text-[#0F7A4D]">Successful</span> : t.status === 'PENDING' ? <span className="text-[#8A5A00]">Pending</span> : <span className="text-[#C8202A]">Failed</span>}
                      </td>
                      <td className="py-3 pr-6 pl-3 text-right text-[13px] whitespace-nowrap text-[#5E6A80]">{shortDate(t.createdAt)}, {clock(t.createdAt)}</td>
                    </tr>
                  ))}
                  {st && !st.recentTransactions?.length && (
                    <tr>
                      <td colSpan={6} className="px-6 py-10 text-center text-[#5E6A80]">No transactions yet.</td>
                    </tr>
                  )}
                  {!data && (
                    <tr>
                      <td colSpan={6} className="px-6 py-10 text-center text-[#5E6A80]">Loading…</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel className="p-6">
            <FieldToday day={data?.day ?? null} loading={!data} />
          </Panel>
        </div>
      </div>
    </div>
  )
}

function Panel({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <section className={`min-w-0 rounded-md border border-[#DDE3EC] bg-white ${className}`}>{children}</section>
}

function Figure({ label, value, note, warn, last }: { label: string; value: string; note: string; warn?: boolean; last?: boolean }) {
  return (
    <div className={`border-[#E3E8F0] px-6 py-5 ${last ? '' : 'border-b sm:border-r xl:border-b-0'}`}>
      <p className="text-[13px] text-[#5E6A80]">{label}</p>
      <p className={`${serif.className} mt-2 text-[34px] leading-tight font-medium tabular-nums ${warn ? 'text-[#C8202A]' : ''}`}>{value}</p>
      <p className="mt-1.5 min-h-4 text-xs text-[#5E6A80]">{note}</p>
    </div>
  )
}

function QueueRow({ href, label, note, count, urgent }: { href: string; label: string; note: string; count: number | null | undefined; urgent?: boolean }) {
  const has = !!count
  return (
    <Link href={href} className="flex min-h-14 items-center gap-3.5 border-t border-[#EEF1F6] px-6 py-2 transition hover:bg-[#F5F7FB]">
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{label}</span>
        <span className="mt-0.5 block text-xs text-[#5E6A80]">{note}</span>
      </span>
      <span
        className={`flex h-[26px] min-w-7 items-center justify-center rounded-full px-2 text-[13px] font-bold ${
          count == null ? 'bg-[#F2F4F8] text-[#5E6A80]' : has ? (urgent ? 'bg-[#FDECEC] text-[#C8202A]' : 'bg-[#EEF2F9] text-[#1E3561]') : 'bg-[#F2F4F8] text-[#5E6A80]'
        }`}
      >
        {count == null ? '–' : count}
      </span>
      <ChevronRight size={16} className="text-[#5E6A80]" aria-hidden="true" />
    </Link>
  )
}

function MoneyMoving({ flow, loading }: { flow?: { day: string; credit: number; debit: number }[]; loading: boolean }) {
  const [hover, setHover] = useState<number | null>(null)
  const head = (
    <div className="flex flex-wrap items-baseline justify-between gap-3">
      <h2 className={`${serif.className} text-[22px] font-medium`}>Money moving</h2>
      <div className="flex gap-4 text-[13px] text-[#5E6A80]">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 bg-[#1E3561]" />Money in</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 bg-[#A9B8D6]" />Money out</span>
        <span>Last 14 days</span>
      </div>
    </div>
  )
  if (!flow)
    return (
      <div className="p-6">
        {head}
        <p className="mt-16 mb-16 text-center text-sm text-[#5E6A80]">{loading ? 'Loading…' : 'This chart appears once the OWODE server update is live.'}</p>
      </div>
    )
  const max = Math.max(1, ...flow.map((d) => Math.max(d.credit, d.debit)))
  const inT = flow.reduce((t, d) => t + d.credit, 0)
  const outT = flow.reduce((t, d) => t + d.debit, 0)
  const dayLabel = (d: string) => new Date(d + 'T12:00:00+01:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' })
  const h = hover != null ? flow[hover] : null
  return (
    <div className="p-6">
      {head}
      <p className="mt-1 h-5 text-[13px] text-[#2B3648]" aria-live="polite">
        {h ? <>{dayLabel(h.day)}: in {naira(h.credit)}, out {naira(h.debit)}</> : null}
      </p>
      <div className="mt-2 flex h-[200px] items-end gap-[6px] border-b border-[#DDE3EC]" role="img" aria-label={`Money in and out each day for the last 14 days. In ${naira(inT)}, out ${naira(outT)}.`}>
        {flow.map((d, i) => (
          <div
            key={d.day}
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
            className={`flex h-full flex-1 items-end justify-center gap-[3px] rounded-t-sm ${hover === i ? 'bg-[#F2F4F8]' : ''}`}
          >
            <span className="w-full max-w-4 bg-[#1E3561]" style={{ height: `${(d.credit / max) * 100}%` }} />
            <span className="w-full max-w-4 bg-[#A9B8D6]" style={{ height: `${(d.debit / max) * 100}%` }} />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-[#5E6A80]">
        <span>{dayLabel(flow[0].day)}</span>
        <span>{dayLabel(flow[7].day)}</span>
        <span>Today</span>
      </div>
      <div className="mt-5 flex flex-wrap gap-8 border-t border-[#E3E8F0] pt-4">
        <Total label="Money in" value={naira(inT)} />
        <Total label="Money out" value={naira(outT)} />
        <Total label="Difference" value={(inT - outT >= 0 ? '+' : '−') + naira(Math.abs(inT - outT))} good={inT - outT >= 0} />
      </div>
    </div>
  )
}

function Total({ label, value, good }: { label: string; value: string; good?: boolean }) {
  return (
    <div>
      <p className="text-xs text-[#5E6A80]">{label}</p>
      <p className={`${serif.className} mt-1 text-xl tabular-nums ${good ? 'text-[#0F7A4D]' : ''}`}>{value}</p>
    </div>
  )
}

function FieldToday({ day, loading }: { day: DayBoard | null; loading: boolean }) {
  return (
    <>
      <div className="flex items-baseline justify-between">
        <h2 className={`${serif.className} text-[22px] font-medium`}>Field today</h2>
        <Link href="/dashboard/agents" className="text-sm font-semibold text-[#1E3561] hover:text-[#0F1E3D]">Day board</Link>
      </div>
      {!day ? (
        <p className="mt-6 text-sm text-[#5E6A80]">{loading ? 'Loading…' : 'Field figures are not available right now.'}</p>
      ) : (
        <>
          <p className="mt-3.5 text-sm text-[#2B3648]">
            {day.totals.agents ? `${day.totals.started} of ${day.totals.agents} agents have started` : 'No agents yet'}
          </p>
          <div className="mt-3.5 grid grid-cols-2 gap-3">
            <div className="rounded-md bg-[#F5F7FB] px-3.5 py-3">
              <p className="text-xs text-[#5E6A80]">Collected</p>
              <p className={`${serif.className} mt-1 text-xl tabular-nums`}>{naira(day.totals.collected)}</p>
            </div>
            <div className="rounded-md bg-[#0F1E3D] px-3.5 py-3">
              <p className="text-xs text-[#A9B8D6]">Cash held</p>
              <p className={`${serif.className} mt-1 text-xl text-white tabular-nums`}>{naira(day.totals.cashInHand)}</p>
            </div>
          </div>
          <ul className="mt-4">
            {day.agents.slice(0, 6).map((a) => {
              const working = a.started && !a.endedAt
              return (
                <li key={a.agentId} className="flex items-center gap-2.5 border-t border-[#EEF1F6] py-2.5 text-sm">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${working ? 'bg-[#0F7A4D]' : a.started ? 'bg-[#1E3561]' : 'bg-[#B4BDCB]'}`} />
                  <Link href={`/dashboard/agents/${a.agentId}`} className="flex-1 truncate font-semibold hover:text-[#1E3561]">{a.name}</Link>
                  <span className="text-[13px] whitespace-nowrap text-[#5E6A80]">
                    {working ? `since ${clock(a.startedAt)}` : a.endedAt ? `ended ${clock(a.endedAt)}` : 'not started'}
                  </span>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </>
  )
}
