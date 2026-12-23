// Owodeexpress field agents: everything the dashboard reads and does.
// All of it lives on the OWODE server under /api/field/admin.
import api from './api'

export type Pos = { latitude: number; longitude: number; accuracy?: number | null }

export type DayRow = {
  agentId: string; name: string; phone: string
  started: boolean; startedAt: string | null; endedAt: string | null; shiftId: string | null
  start: Pos | null; end: Pos | null
  hours: number; trackingOn: boolean; trailPoints: number
  payments: number; collected: number; noPayment: number
  firstPaymentAt: string | null; lastSeenAt: string | null; cashInHand: number
}
export type DayBoard = {
  day: string
  totals: { agents: number; started: number; ended: number; collected: number; payments: number; cashInHand: number }
  agents: DayRow[]
}

export type OverviewAgent = {
  id: string; name: string; phone: string; isActive: boolean; savers: number
  todayTotal: number; todayCount: number; noPaymentToday: number
  cashInHand: number; cashSince: string | null; lastConfirmedHandIn: string | null
  cashBlocked?: boolean // over ₦50,000 or held over 2 days: can't record more cash until they hand in
}
export type Handover = {
  id: string; reference: string; agentId: string; agent?: string
  expectedAmount: number; declaredAmount: number; short: number; collectionCount: number
  bankName: string | null; depositReference: string | null; createdAt: string
}
export type Withdrawal = {
  id: string; reference: string; saver?: string; agent?: string
  amount: number; commission: number; payout: number
  bankName: string; accountNumber: string; accountName: string
  status: 'PENDING' | 'APPROVED'; firstApprovedBy: string | null; at: string
  // Payout code: approve/paid only after an admin enters the code the contributor received.
  codeOn?: boolean; codeTo?: 'saver' | 'admins' | null; codeSentAt?: string | null; codeExpired?: boolean
  confirmedAt?: string | null; saverPhone?: string
}
export type Dispute = {
  id: string; reference: string; saver?: string; agent?: string; amount: number
  reason: string | null; at: string; disputedAt: string | null; latitude: number | null; longitude: number | null
}
export type Overview = {
  twoAdmins: boolean
  totals: { agents: number; savers: number; todayTotal: number; cashInHand: number; handInsWaiting: number; withdrawalsWaiting: number; disputes: number; cardsWaiting?: number }
  agents: OverviewAgent[]
  handovers: Handover[]
  withdrawals: Withdrawal[]
  disputes: Dispute[]
  cards?: PaperCard[]
}
// What a saver already paid on a paper Ajọ card, typed by their agent (older app builds sent a photo of the
// card instead): payments are added only when you approve.
export type PaperCard = {
  id: string; reference: string; saverId: string; agentId: string; saver?: string; agent?: string
  payments: number; perPayment: number; total: number; firstDate: string; lastDate: string; note: string | null; at: string
  hasPhoto?: boolean
}

// OLCB: the OWODE Local Contributors Database, every Owodeexpress contributor with their photo.
export type OlcbRow = {
  id: string; name: string; phone: string; noPhone: boolean
  occupation: string | null; address: string | null; area: string | null
  agent: string | null; agentId: string; planAmount: number; frequency: string; isActive: boolean; joined: string
  hasPhoto: boolean; photoAt: string | null
}
export type Olcb = {
  total: number; page: number; pages: number
  counts: { contributors: number; withPhoto: number; noPhoto: number }
  agents: { id: string; name: string }[]
  contributors: OlcbRow[]
}

// Money check: what contributors are owed against what OWODE holds. Agents' contributors only.
export type MoneyAgent = {
  id: string; name: string; contributors: number; owed: number
  cash: number; cashSince: string | null; short: number
  collected: number; share: number // last 31 days, and OWODE's 1 in 31 of it
  noCard: number; noPhone: number
}
export type MoneyNow = {
  contributors: number; owed: number; withAgents: number; shouldBeInBank: number
  shortHandIns: number; overpaid: number; overpaidPeople: number; disputed: number
  handIns: { count: number; expected: number; declared: number }
  withdrawals: { count: number; payout: number }
  cards: { none: number; waiting: number; waitingTotal: number }
  noPhone: number
  commission: { taken: number; waiting: number }
  agents: MoneyAgent[]
}
export type MoneyCheckRow = {
  id: string; bankBalance: number; owed: number; withAgents: number; handInsWaiting: number; shortHandIns: number; overpaid: number
  shouldBeInBank: number; gap: number; contributors: number; noCard: number; note: string | null; createdByName: string; createdAt: string
}
export type MoneyCheck = { now: MoneyNow; checks: MoneyCheckRow[]; ready: boolean }

export type Stop = {
  kind: 'payment' | 'no_payment'; saver?: string; at: string
  amount?: number; status?: string; reason?: string
  latitude: number | null; longitude: number | null
}
export type AgentDay = {
  day: string
  agent: { id: string; name: string; phone: string }
  shift: null | {
    id: string; day: string; startedAt: string; endedAt: string | null
    start: Pos | null; end: Pos | null; trackingOn: boolean; hasSelfie: boolean
  }
  distanceKm: number
  trail: (Pos & { at: string })[]
  stops: Stop[]
}
export type AgentDetail = {
  agent: { id: string; fullName: string; phone: string; isActive: boolean }
  savers: {
    id: string; name?: string; phone?: string; planAmount: number; frequency: string; area: string | null; isActive: boolean
    balance: number; totalCollected: number; payments: number; disputed: number; stampsThisCycle: number
    cyclesCompleted: number; commissionDue: number; withdrawable: number; openWithdrawal: boolean; lastPaidAt: string | null
  }[]
  collections: { id: string; reference: string; saver?: string; amount: number; method: string; status: string; at: string; latitude: number | null; longitude: number | null; handedIn: boolean }[]
  visits: { saver?: string; reason: string; note: string | null; at: string; latitude: number | null; longitude: number | null }[]
  handovers: { id: string; reference: string; expectedAmount: number; declaredAmount: number; collectionCount: number; status: string; reviewNote: string | null; createdAt: string }[]
  fixes?: { saver?: string; field: 'name' | 'phone'; oldValue: string | null; newValue: string; at: string }[]
}

const get = async <T,>(url: string, params?: Record<string, string>) => (await api.get(url, { params })).data.data as T
const post = async <T,>(url: string, body: unknown) => (await api.post(url, body)).data.data as T

export const field = {
  overview: () => get<Overview>('/field/admin/overview'),
  day: (date: string) => get<DayBoard>('/field/admin/day', { date }),
  agent: (id: string) => get<AgentDetail>(`/field/admin/agents/${id}`),
  agentDay: (id: string, date: string) => get<AgentDay>(`/field/admin/agents/${id}/day`, { date }),
  selfie: (shiftId: string) => get<{ mime: string; data: string }>(`/field/admin/shifts/${shiftId}/selfie`),
  mapConfig: () => get<{ googleMapsKey?: string | null; arcgisKey?: string | null }>('/field/admin/map-config'),
  slip: (handoverId: string) => get<{ mime: string; data: string }>(`/field/admin/handovers/${handoverId}/slip`),
  addAgent: (fullName: string, phone: string) => post<{ id: string; name: string; phone: string; hadAccount: boolean }>('/field/admin/agents', { fullName, phone }),
  reviewHandover: (id: string, action: 'confirm' | 'reject', note?: string) => post<{ reference: string; status: string }>(`/field/admin/handovers/${id}/review`, { action, note }),
  reviewWithdrawal: (id: string, action: 'approve' | 'paid' | 'reject', reason?: string) =>
    post<{ reference: string; status: string; awaitingSecond: boolean }>(`/field/admin/withdrawals/${id}/review`, { action, reason }),
  sendPayoutCode: (id: string) => post<{ reference: string; sentTo: 'saver' | 'admins' }>(`/field/admin/withdrawals/${id}/code`, {}),
  confirmPayoutCode: (id: string, code: string) => post<{ reference: string; confirmed: boolean }>(`/field/admin/withdrawals/${id}/confirm`, { code }),
  resolveDispute: (id: string, action: 'keep' | 'void', note: string) => post<{ reference: string; status: string }>(`/field/admin/collections/${id}/resolve`, { action, note }),
  moveSaver: (saverId: string, agentId: string) => post<{ saverId: string; agent: string }>(`/field/admin/savers/${saverId}/move`, { agentId }),
  cardPhoto: (id: string) => get<{ mime: string; data: string }>(`/field/admin/cards/${id}/photo`),
  reviewCard: (id: string, action: 'approve' | 'reject', note?: string) => post<{ reference: string; status: string; payments: number; total: number }>(`/field/admin/cards/${id}/review`, { action, note }),
  olcb: (params: { q?: string; agent?: string; photo?: '' | 'yes' | 'no'; page?: number }) =>
    get<Olcb>('/field/admin/olcb', Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v != null).map(([k, v]) => [k, String(v)]))),
  money: () => get<MoneyCheck>('/field/admin/money'),
  saveMoneyCheck: (bankBalance: string, note?: string) => post<MoneyCheck>('/field/admin/money', { bankBalance, note }),
  saverPhoto: (saverId: string) => get<{ mime: string; data: string; at: string }>(`/field/admin/savers/${saverId}/photo`),
  setAgentActive: (agentId: string, active: boolean) => post<{ id: string; name: string; isActive: boolean; changed: boolean; cashInHand: number; savers: number }>(`/field/admin/agents/${agentId}/active`, { active }),
}

// ---------- formatting (always Lagos time) ----------
const TZ = 'Africa/Lagos'
export const naira = (n: number | null | undefined) => '₦' + (Math.round((Number(n) || 0) * 100) / 100).toLocaleString('en-NG')
export const lagosDay = (d: Date = new Date()) => d.toLocaleDateString('en-CA', { timeZone: TZ })
export const shiftDay = (day: string, by: number) => {
  const d = new Date(day + 'T12:00:00+01:00')
  return lagosDay(new Date(d.getTime() + by * 86_400_000))
}
export const clock = (v: string | Date | null | undefined) =>
  v ? new Date(v).toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: TZ }).replace(/\s?([AP]M)$/i, (_, m) => ' ' + m.toLowerCase()) : '—'
export const shortDate = (v: string | Date | null | undefined) =>
  v ? new Date(v).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: TZ }) : '—'
export const dateAndTime = (v: string | Date | null | undefined) => (v ? `${shortDate(v)}, ${clock(v)}` : '—')
export const longDay = (day: string) =>
  new Date(day + 'T12:00:00+01:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: TZ })
export const daysSince = (v: string | null | undefined) => (v ? Math.floor((Date.now() - new Date(v).getTime()) / 86_400_000) : 0)
export const hoursText = (h: number) => {
  if (!h) return '—'
  const whole = Math.floor(h)
  const mins = Math.round((h - whole) * 60)
  return mins ? `${whole}h ${mins}m` : `${whole}h`
}
export const mapLink = (lat: number | null | undefined, lng: number | null | undefined) =>
  lat != null && lng != null ? `https://www.google.com/maps?q=${lat},${lng}` : null

// A readable message from any failed call.
export const problem = (e: unknown, fallback = 'Something went wrong. Try again.') => {
  const err = e as { response?: { status?: number; data?: unknown }; message?: string }
  const data = err?.response?.data as { message?: string } | string | undefined
  if (err?.response?.status === 404 && (typeof data !== 'object' || !data?.message))
    return 'The OWODE server does not have this yet. Run the latest server update, then refresh.'
  if (err?.response?.status === 401) return 'Your session has ended. Log out and sign in again.'
  if (typeof data === 'object' && data?.message) return data.message
  if (!err?.response) return 'Could not reach the OWODE server. Check your internet and try again.'
  return fallback
}

export const me = (): { id?: string; fullName?: string } => {
  if (typeof window === 'undefined') return {}
  try {
    return JSON.parse(localStorage.getItem('owode_admin_user') || '{}')
  } catch {
    return {}
  }
}
