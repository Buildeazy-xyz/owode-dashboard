// ÈÈRÀ (Fadaka's AI workforce) inside the admin portal.
// Everything goes through the OWODE server (/api/admin/eera), which holds ÈÈRÀ's key and says which admin is acting.
import api from './api'

export type EeraPage = 'exec' | 'field' | 'finance' | 'growth' | 'compliance' | 'security'
export type Chart = { title: string; unit?: string; labels: string[]; values: number[] }
export type Reply = { reply: string; at: string | null; charts: Chart[]; drafts: string[]; blocked: string | null; stale?: boolean }
export type PageInfo = { page: EeraPage; no: string; name: string; available: boolean }
export type SendResult = { total?: number; sent?: number; failed?: number; skipped?: Record<string, number>; failure_reasons?: Record<string, number> }
export type Draft = {
  id: string; agent: string; kind: string; title: string; to: string; audience: number | null
  channel: string; text: string; sample: boolean; status: 'pending' | 'approved' | 'rejected'
  createdAt: string; decidedAt: string | null; decidedBy: string | null
  send: null | { status: 'sending' | 'sent' | 'failed' | 'unclear'; channel: string; by: string; at: string; message?: string; result?: SendResult | null }
}
export type Inbox = { drafts: Draft[]; counts: { pending: number; approved: number; rejected: number }; sendingOn: boolean }
export type SendPreview = {
  id: string; text: string; can: boolean; reason?: string; who?: string; count?: number
  channels: Record<string, string>; suggested: string; note?: string
  again?: { status: string; message?: string } | null
}
export type Turn = { role: 'user' | 'assistant'; content: string }

const data = <T,>(p: Promise<{ data: { data: T } }>) => p.then((r) => r.data.data)

export const eera = {
  pages: () => data<PageInfo[]>(api.get('/admin/eera/pages')),
  briefing: (page: EeraPage, refresh = false) => data<Reply>(api.get(`/admin/eera/${page}/briefing${refresh ? '?refresh=1' : ''}`)),
  ask: (page: EeraPage, message: string, history: Turn[]) => data<Reply>(api.post(`/admin/eera/${page}/ask`, { message, history })),
  approvals: (status: 'pending' | 'approved' | 'rejected') => data<Inbox>(api.get(`/admin/eera/approvals?status=${status}`)),
  decide: (id: string, decision: 'approve' | 'reject') => data<Draft>(api.post(`/admin/eera/approvals/${encodeURIComponent(id)}`, { decision })),
  sendPreview: (id: string) => data<SendPreview>(api.get(`/admin/eera/approvals/${encodeURIComponent(id)}/send`)),
  send: (id: string, channel: string) => data<Draft>(api.post(`/admin/eera/approvals/${encodeURIComponent(id)}/send`, { channel })),
}

// What each ÈÈRÀ worker does here, in OWODE's words. Questions are for live OWODE records (no sample names).
export const PAGES: Record<EeraPage, { no: string; title: string; role: string; blurb: string; brief: string; ask: string; placeholder: string; suggest: string[] }> = {
  exec: {
    no: '06', title: 'Executive', role: 'Executive Intelligence',
    blurb: 'Briefs management every morning and answers questions about the business. Reads reports only.',
    brief: 'Morning briefing', ask: 'Ask about the business', placeholder: 'e.g. How much did we collect this week?',
    suggest: ['How much did we collect this week?', 'What needs my attention today?', 'Who is behind on payments?', 'Cash vs bank transfer this month?'],
  },
  field: {
    no: '02', title: 'Field', role: 'Field Operations',
    blurb: 'Follows the Owodeexpress agents: when they start and end the day, savers visited or missed, and cash not handed in. Can draft a reminder to an agent.',
    brief: 'Field briefing', ask: 'Ask about the field', placeholder: 'e.g. Who started late this week?',
    suggest: ['How did the field go yesterday?', 'Who is holding cash?', 'Which savers were missed this week?', 'Who has started today?', 'Which savers haven’t paid in a while?'],
  },
  finance: {
    no: '03', title: 'Finance', role: 'Finance & Reconciliation',
    blurb: 'Matches the money that reached the bank with wallet credits and explains anything that doesn’t add up. Never credits, reverses or refunds.',
    brief: 'Reconciliation briefing', ask: 'Ask about the money', placeholder: 'e.g. Did any transfer not reach a wallet?',
    suggest: ['Does yesterday’s money add up?', 'Which transfers never reached a wallet?', 'Was anything credited twice?', 'Why is the bank short of the wallets?'],
  },
  growth: {
    no: '04', title: 'Growth', role: 'Growth & Retention',
    blurb: 'Finds members who never started, went quiet or are close to a goal, and drafts messages for them. Never promises returns.',
    brief: 'Growth briefing', ask: 'Ask about growth', placeholder: 'e.g. Who signed up but never saved?',
    suggest: ['How are we growing?', 'Who signed up but never saved?', 'Who went quiet this month?', 'Who is close to their savings goal?'],
  },
  compliance: {
    no: '05', title: 'Compliance', role: 'Compliance & Risk',
    blurb: 'Flags missing KYC, accounts over their limits and unusual patterns. Never freezes or reports anyone, and a flag is never proof.',
    brief: 'Compliance briefing', ask: 'Ask about KYC and risk', placeholder: 'e.g. Who is over their tier limit?',
    suggest: ['Who is overdue on KYC?', 'Which accounts are over their limits?', 'Any unusual patterns this week?', 'Show the review queue'],
  },
  security: {
    no: '07', title: 'Security', role: 'Security & Fraud Shield',
    blurb: 'Watches logins, transfers and new phones for hackers, scams and fraud, and says who should act. Alert only.',
    brief: 'Security briefing', ask: 'Ask about security', placeholder: 'e.g. Did anyone break in last night?',
    suggest: ['Did anyone break in last night?', 'Show the high alerts', 'Any new phones on old accounts?', 'Any scam calls reported?'],
  },
}
export const isPage = (p: unknown): p is EeraPage => typeof p === 'string' && p in PAGES

const short = (n: number) => (Math.abs(n) >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'm' : Math.abs(n) >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'k' : String(Math.round(n * 10) / 10))
export const chartValue = (unit: string | undefined, v: number) => (unit === 'naira' ? '₦' + short(v) : unit === 'percent' ? Math.round(v) + '%' : short(v))
export const prepared = (at?: string | null) =>
  at ? new Date(at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Africa/Lagos' }) : ''
