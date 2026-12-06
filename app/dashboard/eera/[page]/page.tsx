'use client'
// One ÈÈRÀ worker (06 Executive, 02 Field, 03 Finance, 04 Growth, 05 Compliance, 07 Security) on live OWODE records:
// its briefing on the left, a conversation on the right. ÈÈRÀ reads only; anything it drafts waits in Approvals.
import { FormEvent, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ArrowUp, Inbox, Loader2, RefreshCw } from 'lucide-react'
import { PageHeader, HeaderButton } from '../../../../components/shell/PageHeader'
import { Panel, PanelTitle, EeraNote, ReplyText, Bars, DraftLinks, Alert, Lines } from '../../../../components/eera/parts'
import { eera, EeraPage, PAGES, Reply, Turn, isPage, prepared } from '../../../../lib/eera'
import { problem } from '../../../../lib/field'

export default function EeraWorkPage() {
  const { page } = useParams<{ page: string }>()
  if (!isPage(page))
    return (
      <div>
        <PageHeader title="ÈÈRÀ" note="Fadaka's AI workforce" />
        <Alert>There is no ÈÈRÀ page called “{String(page)}”. Pick one from the menu.</Alert>
      </div>
    )
  return <Work key={page} page={page} />
}

type Msg = Turn & { drafts?: string[]; error?: boolean }

function Work({ page }: { page: EeraPage }) {
  const cfg = PAGES[page]
  const [brief, setBrief] = useState<{ data?: Reply; err?: string } | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [q, setQ] = useState('')
  const [asking, setAsking] = useState(false)
  const thread = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let live = true
    eera.briefing(page).then((d) => live && setBrief({ data: d })).catch((e) => live && setBrief({ err: problem(e, 'ÈÈRÀ couldn’t prepare the briefing.') }))
    return () => {
      live = false
    }
  }, [page])

  useEffect(() => {
    thread.current?.scrollTo({ top: thread.current.scrollHeight, behavior: 'smooth' })
  }, [msgs, asking])

  const refresh = async () => {
    setRefreshing(true)
    try {
      setBrief({ data: await eera.briefing(page, true) })
    } catch (e) {
      setBrief((b) => ({ ...b, err: problem(e, 'ÈÈRÀ couldn’t prepare a new briefing.') }))
    } finally {
      setRefreshing(false)
    }
  }

  const ask = async (text: string) => {
    const message = text.trim()
    if (!message || asking) return
    const history: Turn[] = msgs.filter((m) => !m.error).slice(-10).map(({ role, content }) => ({ role, content }))
    setMsgs((m) => [...m, { role: 'user', content: message }])
    setQ('')
    setAsking(true)
    try {
      const r = await eera.ask(page, message, history)
      setMsgs((m) => [...m, { role: 'assistant', content: r.reply, drafts: r.drafts }])
      if (r.drafts?.length) window.dispatchEvent(new Event('owode:badges'))
    } catch (e) {
      setMsgs((m) => [...m, { role: 'assistant', content: problem(e, 'ÈÈRÀ couldn’t answer just now. Try again.'), error: true }])
    } finally {
      setAsking(false)
    }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    ask(q)
  }

  const b = brief?.data
  return (
    <div>
      <PageHeader
        title={cfg.title}
        note={<EeraNote no={cfg.no} role={cfg.role} />}
        actions={
          <>
            <Link href="/dashboard/eera/approvals" className="inline-flex h-[42px] items-center gap-2 rounded-md border border-white/25 px-4 text-sm font-semibold text-white transition hover:bg-white/10">
              <Inbox size={16} aria-hidden="true" /> Approvals
            </Link>
            <HeaderButton onClick={refresh} disabled={refreshing || !brief}>
              <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} aria-hidden="true" /> {refreshing ? 'Preparing…' : 'New briefing'}
            </HeaderButton>
          </>
        }
      />

      <p className="mb-6 max-w-3xl text-sm text-[#5E6A80]">
        {cfg.blurb} <span className="font-semibold text-[#2B3648]">Live OWODE records, confidential.</span>
      </p>

      <div className="grid items-start gap-6 xl:grid-cols-5">
        <Panel className="p-6 xl:col-span-3" label={cfg.brief}>
          <PanelTitle aside={b?.at ? `Prepared ${prepared(b.at)}${b.stale ? ' · a fresh one is being made' : ''}` : null}>{cfg.brief}</PanelTitle>
          <div className="mt-4" aria-live="polite" aria-busy={!brief || refreshing}>
            {brief?.err && <Alert>{brief.err}</Alert>}
            {!brief && (
              <>
                <Lines />
                <p className="mt-4 text-xs text-[#5E6A80]">ÈÈRÀ is reading the records. The first briefing of the day can take up to a minute.</p>
              </>
            )}
            {b && (
              <div className={brief?.err ? 'mt-4' : ''}>
                {b.blocked ? <Alert>ÈÈRÀ stopped this briefing for safety. Ask a question instead.</Alert> : <ReplyText text={b.reply} />}
                {b.charts?.slice(0, 2).map((c, i) => (
                  <div key={i} className="mt-6 border-t border-[#EEF1F6] pt-5">
                    <Bars chart={c} />
                  </div>
                ))}
                <DraftLinks ids={b.drafts} />
              </div>
            )}
          </div>
        </Panel>

        <Panel className="flex flex-col xl:sticky xl:top-6 xl:col-span-2 xl:max-h-[calc(100vh-48px)]" label={cfg.ask}>
          <div className="flex items-center justify-between border-b border-[#EEF1F6] px-6 py-4">
            <PanelTitle>{cfg.ask}</PanelTitle>
            {msgs.length > 0 && (
              <button type="button" onClick={() => setMsgs([])} className="text-sm font-semibold text-[#1E3561] hover:text-[#0F1E3D]">
                New chat
              </button>
            )}
          </div>

          <div ref={thread} className="min-h-[260px] flex-1 space-y-4 overflow-y-auto px-6 py-5" aria-live="polite">
            {msgs.length === 0 && !asking && (
              <div>
                <p className="text-sm text-[#5E6A80]">Ask in plain words. ÈÈRÀ answers with the facts from OWODE’s records and who should act.</p>
                <div className="mt-4 flex flex-col items-start gap-2">
                  {cfg.suggest.map((s) => (
                    <button key={s} type="button" onClick={() => ask(s)} className="rounded-md border border-[#C9D2E0] px-3 py-2 text-left text-sm font-medium text-[#1E3561] transition hover:bg-[#F2F4F8]">
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {msgs.map((m, i) =>
              m.role === 'user' ? (
                <div key={i} className="flex justify-end">
                  <p className="max-w-[85%] rounded-md bg-[#1E3561] px-3.5 py-2.5 text-sm text-white">{m.content}</p>
                </div>
              ) : (
                <div key={i} className={`max-w-[95%] rounded-md px-4 py-3 ${m.error ? 'bg-[#FEF3F2] text-[#912018]' : 'bg-[#F5F7FB]'}`}>
                  {m.error ? <p className="text-sm">{m.content}</p> : <ReplyText text={m.content} size="sm" />}
                  <DraftLinks ids={m.drafts || []} />
                </div>
              ),
            )}
            {asking && (
              <p className="inline-flex items-center gap-2 rounded-md bg-[#F5F7FB] px-4 py-3 text-sm text-[#5E6A80]">
                <Loader2 size={15} className="animate-spin" aria-hidden="true" /> ÈÈRÀ is checking the records…
              </p>
            )}
          </div>

          <form onSubmit={submit} className="flex gap-2 border-t border-[#EEF1F6] p-4">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              maxLength={1000}
              placeholder={cfg.placeholder}
              aria-label="Your question"
              className="h-11 min-w-0 flex-1 rounded-md border border-[#C9D2E0] px-3.5 text-sm outline-none placeholder:text-[#8A94A6] focus:border-[#1E3561] focus:ring-2 focus:ring-[#1E3561]/15"
            />
            <button
              type="submit"
              disabled={asking || !q.trim()}
              className="inline-flex h-11 items-center gap-1.5 rounded-md bg-[#1E3561] px-4 text-sm font-semibold text-white transition hover:bg-[#0F1E3D] disabled:opacity-50"
            >
              <ArrowUp size={16} aria-hidden="true" /> Ask
            </button>
          </form>
        </Panel>
      </div>
    </div>
  )
}
