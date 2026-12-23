'use client'
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter, usePathname } from 'next/navigation'
import {
  LayoutGrid, ArrowLeftRight, TriangleAlert, Users, IdCard, Repeat, ShieldCheck, SquareCheck, Target, MapPin,
  Bell, LogOut, X, Menu, CircleCheck, Loader2, Gauge, Route, Landmark, TrendingUp, Scale, ShieldAlert, Inbox, BookUser, Vault, type LucideIcon,
} from 'lucide-react'
import { adminAPI } from '../../lib/api'
import { field } from '../../lib/field'
import { eera } from '../../lib/eera'
import { serif } from '../../lib/fonts'

type Item = { href: string; label: string; icon: LucideIcon; badge?: 'kyc' | 'approvals' | 'field' | 'eera' }
const GROUPS: { label?: string; items: Item[] }[] = [
  { items: [{ href: '/dashboard', label: 'Overview', icon: LayoutGrid }] },
  { label: 'Money', items: [
    { href: '/dashboard/money', label: 'Money check', icon: Vault },
    { href: '/dashboard/transactions', label: 'Transactions', icon: ArrowLeftRight },
    { href: '/dashboard/recovery', label: 'Recovery', icon: TriangleAlert },
  ] },
  { label: 'Members', items: [
    { href: '/dashboard/users', label: 'Users', icon: Users },
    { href: '/dashboard/kyc', label: 'KYC review', icon: IdCard, badge: 'kyc' },
  ] },
  { label: 'Àjọ', items: [
    { href: '/dashboard/ajo', label: 'Standard Àjọ', icon: Repeat },
    { href: '/dashboard/guaranteed', label: 'Guaranteed Àjọ', icon: ShieldCheck },
    { href: '/dashboard/ajo-approvals', label: 'Àjọ approvals', icon: SquareCheck, badge: 'approvals' },
    { href: '/dashboard/savings', label: 'Savings goals', icon: Target },
  ] },
  { label: 'Field', items: [
    { href: '/dashboard/agents', label: 'Field agents', icon: MapPin, badge: 'field' },
    { href: '/dashboard/olcb', label: 'OLCB contributors', icon: BookUser },
  ] },
  // ÈÈRÀ: Fadaka's AI workforce, on OWODE's live records (through the OWODE server).
  { label: 'ÈÈRÀ', items: [
    { href: '/dashboard/eera/exec', label: 'Executive', icon: Gauge },
    { href: '/dashboard/eera/field', label: 'Field', icon: Route },
    { href: '/dashboard/eera/finance', label: 'Finance', icon: Landmark },
    { href: '/dashboard/eera/growth', label: 'Growth', icon: TrendingUp },
    { href: '/dashboard/eera/compliance', label: 'Compliance', icon: Scale },
    { href: '/dashboard/eera/security', label: 'Security', icon: ShieldAlert },
    { href: '/dashboard/eera/approvals', label: 'Approvals', icon: Inbox, badge: 'eera' },
  ] },
]

const TEMPLATES = [
  { title: '🎉 New Ajo Group!', body: 'A new Ajo group is now available! Join now before spots fill up.' },
  { title: '💰 Payment Reminder', body: 'Your Ajo contribution is due today. Please make your payment.' },
  { title: '🛡️ Verify Your Account', body: 'Complete your KYC verification to unlock all OWODE features.' },
  { title: '🎊 Special Announcement', body: 'We have exciting news for all OWODE users! Check the app now.' },
]

const lagosDayOfMonth = () => Number(new Date().toLocaleDateString('en-GB', { day: 'numeric', timeZone: 'Africa/Lagos' }))
const noSubscribe = () => () => {}
const readSavedUser = () => localStorage.getItem('owode_admin_user')

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const savedUser = useSyncExternalStore(noSubscribe, readSavedUser, () => null)
  const user = useMemo<{ fullName?: string } | null>(() => {
    if (!savedUser) return null
    try {
      return JSON.parse(savedUser)
    } catch {
      return {}
    }
  }, [savedUser])
  const today = useSyncExternalStore(noSubscribe, lagosDayOfMonth, () => 0)
  const [badges, setBadges] = useState<{ kyc: number; approvals: number; field: number; eera: number }>({ kyc: 0, approvals: 0, field: 0, eera: 0 })
  const [showNotify, setShowNotify] = useState(false)
  const [notifyTitle, setNotifyTitle] = useState('')
  const [notifyBody, setNotifyBody] = useState('')
  const [notifyType, setNotifyType] = useState('all')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [notifyError, setNotifyError] = useState('')
  // Phones and small tablets: the menu slides in from the left instead of taking a fixed column.
  const [menuOpen, setMenuOpen] = useState(false)
  const closeMenu = () => setMenuOpen(false)

  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  useEffect(() => {
    if (!localStorage.getItem('owode_admin_token') || !localStorage.getItem('owode_admin_user')) router.push('/')
  }, [router])

  // Counts on the menu: things waiting for an admin. Each one fails quietly on its own.
  const loadBadges = useCallback(() => {
    adminAPI.getKYCPending().then((r) => setBadges((b) => ({ ...b, kyc: (r.data?.data || []).length }))).catch(() => {})
    adminAPI.getPendingAjo().then((r) => setBadges((b) => ({ ...b, approvals: (r.data?.data || []).length }))).catch(() => {})
    field.overview().then((o) => setBadges((b) => ({ ...b, field: o.totals.handInsWaiting + o.totals.withdrawalsWaiting + o.totals.disputes + (o.totals.cardsWaiting || 0) }))).catch(() => {})
    eera.approvals('pending').then((i) => setBadges((b) => ({ ...b, eera: i.counts.pending }))).catch(() => {})
  }, [])
  useEffect(() => {
    if (!user) return
    loadBadges()
    const t = setInterval(loadBadges, 60_000)
    // Pages fire this after approving, paying or confirming, so the counts drop straight away.
    window.addEventListener('owode:badges', loadBadges)
    return () => {
      clearInterval(t)
      window.removeEventListener('owode:badges', loadBadges)
    }
  }, [user, loadBadges, pathname])

  const handleLogout = () => {
    localStorage.removeItem('owode_admin_token')
    localStorage.removeItem('owode_admin_user')
    router.push('/')
  }

  const closeNotify = () => {
    setShowNotify(false)
    setNotifyError('')
  }

  const handleSendNotification = async () => {
    if (!notifyTitle || !notifyBody) {
      setNotifyError('A title and a message are both needed.')
      return
    }
    try {
      setSending(true)
      setNotifyError('')
      await adminAPI.sendNotification({ title: notifyTitle, body: notifyBody, type: notifyType })
      setSent(true)
      setTimeout(() => {
        setSent(false)
        setShowNotify(false)
        setNotifyTitle('')
        setNotifyBody('')
        setNotifyType('all')
      }, 2000)
    } catch (error) {
      const e = error as { response?: { data?: { message?: string } } }
      setNotifyError(e.response?.data?.message || 'Could not send the notification. Try again.')
    } finally {
      setSending(false)
    }
  }

  const isActive = (href: string) => pathname === href || (href !== '/dashboard' && !!pathname?.startsWith(href + '/'))
  const audience = [
    { key: 'all', label: 'Everyone' },
    { key: 'verified', label: 'Verified only' },
    { key: 'unverified', label: 'Not verified' },
  ]

  return (
    <div className="min-h-screen bg-[#F2F4F8] font-sans text-[#18233A]">
      <header className="fixed inset-x-0 top-0 z-20 flex h-14 items-center gap-3 border-b border-[#E3E8F0] bg-white px-3 lg:hidden">
        <button
          onClick={() => setMenuOpen(true)}
          aria-label="Open menu"
          aria-expanded={menuOpen}
          aria-controls="admin-menu"
          className="relative flex h-10 w-10 items-center justify-center rounded-md text-[#1E3561] hover:bg-[#F2F4F8]"
        >
          <Menu size={22} strokeWidth={2} />
          {badges.kyc + badges.approvals + badges.field + badges.eera > 0 && (
            <span className="absolute top-1.5 right-1.5 h-2.5 w-2.5 rounded-full bg-[#E1262D] ring-2 ring-white" aria-hidden="true" />
          )}
        </button>
        <Image src="/owode-logo-clear.png" alt="OWODE" width={640} height={195} priority className="h-auto w-[110px]" />
        <span className="ml-auto truncate text-xs font-semibold text-[#5E6A80]">Admin portal</span>
      </header>

      {menuOpen && <div className="fixed inset-0 z-30 bg-[#0F1E3D]/50 lg:hidden" onClick={closeMenu} aria-hidden="true" />}

      <aside
        id="admin-menu"
        className={`fixed inset-y-0 left-0 z-40 flex w-72 max-w-[85vw] flex-col border-r border-[#E3E8F0] bg-white transition-transform duration-200 lg:w-64 lg:translate-x-0 ${
          menuOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        }`}
      >
        <button onClick={closeMenu} aria-label="Close menu" className="absolute top-4 right-3 rounded-md p-2 text-[#5E6A80] hover:bg-[#F2F4F8] lg:hidden">
          <X size={20} />
        </button>
        <div className="px-6 pt-6 pb-5">
          <Image src="/owode-logo-clear.png" alt="OWODE Digital Services Limited, Alàjọ Àgbáyé" width={640} height={195} priority className="h-auto w-[176px]" />
          <div className="mt-3.5 flex items-center gap-2.5">
            <span className="h-[2px] w-6 bg-[#E1262D]" />
            <span className="text-xs font-semibold text-[#5E6A80]">Admin portal</span>
          </div>
        </div>

        <nav aria-label="Admin menu" className="flex-1 space-y-[18px] overflow-y-auto px-4 pb-4">
          {GROUPS.map((g, gi) => (
            <div key={gi} className="space-y-0.5">
              {g.label && <p className="mb-1.5 px-3 text-xs font-semibold text-[#5E6A80]">{g.label}</p>}
              {g.items.map((item) => {
                const on = isActive(item.href)
                const count = item.badge ? badges[item.badge] : 0
                const Icon = item.icon
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={closeMenu}
                    aria-current={on ? 'page' : undefined}
                    className={`flex min-h-10 items-center gap-3 rounded-md px-3 text-sm transition ${
                      on ? 'bg-[#1E3561] font-semibold text-white' : 'font-medium text-[#2B3648] hover:bg-[#F2F4F8]'
                    }`}
                  >
                    <Icon size={18} strokeWidth={1.8} className={on ? 'text-white' : 'text-[#5E6A80]'} aria-hidden="true" />
                    <span className="flex-1">{item.label}</span>
                    {count > 0 && (
                      <span className={`flex h-5 min-w-[22px] items-center justify-center rounded-full px-1.5 text-xs font-bold ${on ? 'bg-white text-[#1E3561]' : 'bg-[#E1262D] text-white'}`}>
                        {count > 99 ? '99+' : count}
                      </span>
                    )}
                  </Link>
                )
              })}
            </div>
          ))}
        </nav>

        <div className="space-y-4 border-t border-[#E3E8F0] px-4 pt-4 pb-5">
          <button
            onClick={() => {
              closeMenu()
              setShowNotify(true)
            }}
            className="flex h-[42px] w-full items-center justify-center gap-2.5 rounded-md border border-[#C9D2E0] text-sm font-semibold text-[#1E3561] transition hover:bg-[#F2F4F8]"
          >
            <Bell size={17} strokeWidth={1.8} aria-hidden="true" /> Send notification
          </button>
          <div aria-hidden="true" className="grid grid-cols-[repeat(31,minmax(0,1fr))] gap-[2px] px-1">
            {Array.from({ length: 31 }, (_, i) => {
              const d = i + 1
              const cls = d === today ? 'bg-[#E1262D]' : d < today ? 'bg-[#344A7B]' : 'border border-[#C9D2E0]'
              return <span key={i} className={`block aspect-square ${cls}`} />
            })}
          </div>
          <div className="flex items-center gap-3 px-1">
            <span className={`${serif.className} flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0F1E3D] text-base text-white`}>
              {user?.fullName?.charAt(0) || 'A'}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{user?.fullName}</p>
              <p className="text-xs text-[#5E6A80]">Administrator</p>
            </div>
            <button onClick={handleLogout} aria-label="Log out" title="Log out" className="flex h-9 w-9 items-center justify-center rounded-md text-[#5E6A80] hover:bg-[#F2F4F8] hover:text-[#18233A]">
              <LogOut size={18} strokeWidth={1.8} />
            </button>
          </div>
        </div>
      </aside>

      <main className="min-h-screen min-w-0 px-4 pt-20 pb-10 sm:px-6 lg:ml-64 lg:px-10 lg:pt-8 lg:pb-12">{children}</main>

      {showNotify && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1E3D]/60 p-4" onMouseDown={(e) => e.target === e.currentTarget && closeNotify()}>
          <div role="dialog" aria-modal="true" aria-label="Send a notification" className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-lg bg-white p-5 shadow-2xl sm:p-7">
            <div className="mb-5 flex items-center justify-between">
              <h2 className={`${serif.className} text-2xl font-medium`}>Send a notification</h2>
              <button onClick={closeNotify} aria-label="Close" className="-mr-2 rounded-md p-2 text-[#5E6A80] hover:bg-[#F2F4F8]">
                <X size={18} />
              </button>
            </div>

            {sent ? (
              <div className="py-8 text-center">
                <CircleCheck size={44} className="mx-auto text-[#0F7A4D]" />
                <p className="mt-3 text-lg font-semibold text-[#0F7A4D]">Notification sent</p>
                <p className="mt-1 text-sm text-[#5E6A80]">It is on its way to the members you chose.</p>
              </div>
            ) : (
              <>
                <p className="mb-2 text-sm font-semibold">Send to</p>
                <div className="mb-5 grid grid-cols-3 gap-2">
                  {audience.map((opt) => (
                    <button
                      key={opt.key}
                      onClick={() => setNotifyType(opt.key)}
                      aria-pressed={notifyType === opt.key}
                      className={`h-10 rounded-md text-[13px] font-semibold transition ${
                        notifyType === opt.key ? 'bg-[#1E3561] text-white' : 'border border-[#C9D2E0] text-[#2B3648] hover:bg-[#F2F4F8]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <p className="mb-2 text-sm font-semibold">Start from a ready message</p>
                <div className="mb-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {TEMPLATES.map((t, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        setNotifyTitle(t.title)
                        setNotifyBody(t.body)
                      }}
                      className="rounded-md border border-[#E3E8F0] p-3 text-left transition hover:border-[#A9B8D6] hover:bg-[#F5F7FB]"
                    >
                      <p className="text-xs font-semibold">{t.title}</p>
                      <p className="mt-1 line-clamp-2 text-xs text-[#5E6A80]">{t.body}</p>
                    </button>
                  ))}
                </div>

                <label className="block text-sm font-semibold" htmlFor="notify-title">Title</label>
                <input
                  id="notify-title"
                  type="text"
                  value={notifyTitle}
                  onChange={(e) => setNotifyTitle(e.target.value)}
                  placeholder="e.g. New Àjọ group available"
                  maxLength={50}
                  className="mt-2 h-11 w-full rounded-md border border-[#C9D2E0] px-3.5 text-sm outline-none focus:border-[#344A7B] focus:ring-2 focus:ring-[#344A7B]/20"
                />
                <p className="mt-1 text-right text-xs text-[#5E6A80]">{notifyTitle.length}/50</p>

                <label className="mt-2 block text-sm font-semibold" htmlFor="notify-body">Message</label>
                <textarea
                  id="notify-body"
                  value={notifyBody}
                  onChange={(e) => setNotifyBody(e.target.value)}
                  placeholder="What should members know?"
                  rows={3}
                  maxLength={200}
                  className="mt-2 w-full resize-none rounded-md border border-[#C9D2E0] px-3.5 py-3 text-sm outline-none focus:border-[#344A7B] focus:ring-2 focus:ring-[#344A7B]/20"
                />
                <p className="mt-1 text-right text-xs text-[#5E6A80]">{notifyBody.length}/200</p>

                {notifyTitle && notifyBody && (
                  <div className="mt-3 rounded-lg bg-[#0F1E3D] p-4">
                    <p className="mb-2 text-xs text-[#A9B8D6]">How it looks on a phone</p>
                    <div className="rounded-md bg-white/10 p-3">
                      <p className="text-xs font-semibold text-[#A9B8D6]">OWODE Alajo · now</p>
                      <p className="mt-1 text-sm font-semibold text-white">{notifyTitle}</p>
                      <p className="mt-0.5 text-xs text-white/80">{notifyBody}</p>
                    </div>
                  </div>
                )}

                {notifyError && <p role="alert" className="mt-4 border-l-[3px] border-[#B42318] bg-[#FEF3F2] px-3 py-2 text-sm text-[#912018]">{notifyError}</p>}

                <div className="mt-5 flex gap-3">
                  <button onClick={closeNotify} className="h-11 flex-1 rounded-md border border-[#C9D2E0] text-sm font-semibold text-[#2B3648] hover:bg-[#F2F4F8]">
                    Cancel
                  </button>
                  <button
                    onClick={handleSendNotification}
                    disabled={sending || !notifyTitle || !notifyBody}
                    className="flex h-11 flex-1 items-center justify-center gap-2 rounded-md bg-[#1E3561] text-sm font-semibold text-white hover:bg-[#0F1E3D] disabled:opacity-50"
                  >
                    {sending && <Loader2 size={16} className="animate-spin" />}
                    {sending ? 'Sending…' : 'Send now'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
