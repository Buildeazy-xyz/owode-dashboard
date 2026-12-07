'use client'
import { Suspense, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { Download, Lock, LockOpen, X, Loader2 } from 'lucide-react'
import { adminAPI } from '../../../lib/api'
import { naira, shortDate } from '../../../lib/field'
import { serif } from '../../../lib/fonts'
import { PageHeader, HeaderButton, HeaderSearch } from '../../../components/shell/PageHeader'

interface Wallet {
  balance: number
  totalSaved: number
  totalPayout: number
  isLocked: boolean
}

interface User {
  id: string
  fullName: string
  phone: string
  email: string | null
  role: string
  isVerified: boolean
  isActive: boolean
  trustScore: number
  createdAt: string
  wallet: Wallet | null
}

type Filter = 'all' | 'verified' | 'unverified' | 'locked'
type Sort = 'newest' | 'balance' | 'trust'
const PAGE = 25
const ROLE: Record<string, string> = { AGENT: 'Field agent', ADMIN: 'Admin', CONTRIBUTOR: '' }

export default function UsersPage() {
  return (
    <Suspense fallback={null}>
      <UsersView />
    </Suspense>
  )
}

function UsersView() {
  const sp = useSearchParams()
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [search, setSearch] = useState(sp.get('q') || '')
  const [filter, setFilter] = useState<Filter>('all')
  const [sort, setSort] = useState<Sort>('newest')
  const [page, setPage] = useState(0)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [confirmLock, setConfirmLock] = useState<User | null>(null)
  const [busy, setBusy] = useState('')
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    let live = true
    adminAPI
      .getUsers()
      .then((r) => live && setUsers(r.data.data || []))
      .catch(() => live && setLoadError('Could not load members. Check your connection and refresh the page.'))
      .finally(() => live && setLoading(false))
    return () => {
      live = false
    }
  }, [])

  const handleVerify = async (userId: string) => {
    setBusy(userId)
    setActionError('')
    try {
      await adminAPI.verifyUser(userId)
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, isVerified: true } : u)))
    } catch {
      setActionError('Could not verify this member. Try again.')
    } finally {
      setBusy('')
    }
  }

  const handleLockWallet = async (user: User) => {
    const isLocked = user.wallet?.isLocked ?? false
    setBusy(user.id)
    setActionError('')
    try {
      if (isLocked) await adminAPI.unlockWallet(user.id)
      else await adminAPI.lockWallet(user.id)
      setUsers((prev) => prev.map((u) => (u.id === user.id ? { ...u, wallet: u.wallet ? { ...u.wallet, isLocked: !isLocked } : null } : u)))
      setConfirmLock(null)
    } catch {
      setActionError(isLocked ? 'Could not unlock this wallet. Try again.' : 'Could not lock this wallet. Try again.')
    } finally {
      setBusy('')
    }
  }

  const counts = useMemo(
    () => ({
      all: users.length,
      verified: users.filter((u) => u.isVerified).length,
      unverified: users.filter((u) => !u.isVerified).length,
      locked: users.filter((u) => u.wallet?.isLocked).length,
    }),
    [users],
  )

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = users.filter((u) => {
      if (q && !(u.fullName.toLowerCase().includes(q) || u.phone.includes(q.replace(/\s/g, '')))) return false
      if (filter === 'verified') return u.isVerified
      if (filter === 'unverified') return !u.isVerified
      if (filter === 'locked') return !!u.wallet?.isLocked
      return true
    })
    if (sort === 'balance') list.sort((a, b) => (b.wallet?.balance || 0) - (a.wallet?.balance || 0))
    else if (sort === 'trust') list.sort((a, b) => (a.trustScore || 0) - (b.trustScore || 0))
    return list
  }, [users, search, filter, sort])

  const pages = Math.max(1, Math.ceil(shown.length / PAGE))
  const current = Math.min(page, pages - 1)
  const rows = shown.slice(current * PAGE, current * PAGE + PAGE)
  const selected = users.find((u) => u.id === selectedId) || null

  const download = () => {
    const head = ['Name', 'Phone', 'Email', 'Role', 'Wallet balance', 'Total saved', 'Trust score', 'Verified', 'Wallet locked', 'Joined']
    const cell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const lines = shown.map((u) =>
      [u.fullName, u.phone, u.email, u.role, u.wallet?.balance ?? 0, u.wallet?.totalSaved ?? 0, Math.round(u.trustScore || 0), u.isVerified ? 'Yes' : 'No', u.wallet?.isLocked ? 'Yes' : 'No', new Date(u.createdAt).toISOString().slice(0, 10)].map(cell).join(','),
    )
    const blob = new Blob([[head.map(cell).join(','), ...lines].join('\n')], { type: 'text/csv' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `owode-members-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const chips: { key: Filter; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'verified', label: 'Verified' },
    { key: 'unverified', label: 'Not verified' },
    { key: 'locked', label: 'Locked wallets' },
  ]

  return (
    <div>
      <PageHeader
        title="Users"
        note={loading ? 'Loading…' : `${counts.all.toLocaleString('en-NG')} members, ${counts.verified.toLocaleString('en-NG')} verified`}
        actions={
          <>
            <HeaderSearch
              value={search}
              onChange={(v) => {
                setSearch(v)
                setPage(0)
              }}
              placeholder="Search by name or phone"
            />
            <HeaderButton onClick={download} disabled={!shown.length}>
              <Download size={16} aria-hidden="true" /> Download list
            </HeaderButton>
          </>
        }
      />

      {loadError && <p role="alert" className="mb-4 border-l-[3px] border-[#B42318] bg-[#FEF3F2] px-4 py-3 text-sm text-[#912018]">{loadError}</p>}
      {actionError && <p role="alert" className="mb-4 border-l-[3px] border-[#B42318] bg-[#FEF3F2] px-4 py-3 text-sm text-[#912018]">{actionError}</p>}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Show" className="flex flex-wrap gap-1.5">
          {chips.map((c) => {
            const on = filter === c.key
            return (
              <button
                key={c.key}
                aria-pressed={on}
                onClick={() => {
                  setFilter(c.key)
                  setPage(0)
                }}
                className={`h-9 rounded-full px-3.5 text-[13px] font-semibold transition ${on ? 'bg-[#1E3561] text-white' : 'border border-[#C9D2E0] bg-white text-[#2B3648] hover:bg-[#F5F7FB]'}`}
              >
                {c.label} <span className={on ? 'font-medium text-white/75' : 'font-medium text-[#5E6A80]'}>{counts[c.key].toLocaleString('en-NG')}</span>
              </button>
            )
          })}
        </div>
        <label className="flex items-center gap-2 text-[13px] text-[#5E6A80]">
          Sort
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="h-9 rounded-md border border-[#C9D2E0] bg-white px-2.5 text-[13px] text-[#18233A]">
            <option value="newest">Newest first</option>
            <option value="balance">Highest balance</option>
            <option value="trust">Lowest trust score</option>
          </select>
        </label>
      </div>

      <section className="overflow-hidden rounded-md border border-[#DDE3EC] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8F9FC] text-left text-xs text-[#5E6A80]">
                <th className="border-b border-[#E3E8F0] px-6 py-3 font-semibold">Member</th>
                <th className="border-b border-[#E3E8F0] px-3 py-3 text-right font-semibold">Wallet</th>
                <th className="border-b border-[#E3E8F0] px-3 py-3 font-semibold">Trust score</th>
                <th className="border-b border-[#E3E8F0] px-3 py-3 font-semibold">KYC</th>
                <th className="border-b border-[#E3E8F0] px-3 py-3 font-semibold">Wallet status</th>
                <th className="border-b border-[#E3E8F0] px-3 py-3 font-semibold">Joined</th>
                <th className="border-b border-[#E3E8F0] py-3 pr-6 pl-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => {
                const trust = Math.round(u.trustScore || 0)
                return (
                  <tr key={u.id} className="border-b border-[#EEF1F6] last:border-0 hover:bg-[#FAFBFD]">
                    <td className="px-6 py-3">
                      <div className="flex items-center gap-3">
                        <span className={`${serif.className} flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EEF2F9] text-[15px] text-[#1E3561]`}>{u.fullName.charAt(0)}</span>
                        <span className="min-w-0">
                          <span className="block font-semibold">{u.fullName}</span>
                          <span className="mt-0.5 block text-xs text-[#5E6A80]">
                            {String(u.phone || '').startsWith('nophone:') ? 'No phone yet' : u.phone}
                            {ROLE[u.role] ? ` · ${ROLE[u.role]}` : ''}
                          </span>
                        </span>
                      </div>
                    </td>
                    <td className={`${serif.className} px-3 py-3 text-right text-[15px] tabular-nums`}>{naira(u.wallet?.balance || 0)}</td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="block h-1.5 w-[72px] overflow-hidden rounded-full bg-[#EEF1F6]">
                          <span
                            className={`block h-full ${trust >= 65 ? 'bg-[#1E3561]' : trust >= 35 ? 'bg-[#C98A00]' : 'bg-[#C8202A]'}`}
                            style={{ width: `${Math.min(100, Math.max(0, trust))}%` }}
                          />
                        </span>
                        <span className="text-[13px] text-[#2B3648] tabular-nums">{trust}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-[13px] font-semibold">
                      {u.isVerified ? <span className="text-[#0F7A4D]">Verified</span> : <span className="text-[#8A5A00]">Not verified</span>}
                    </td>
                    <td className="px-3 py-3 text-[13px]">
                      {u.wallet?.isLocked ? (
                        <span className="inline-flex h-6 items-center rounded-full bg-[#FDECEC] px-2.5 font-semibold text-[#C8202A]">Locked</span>
                      ) : u.wallet ? (
                        <span className="text-[#2B3648]">Active</span>
                      ) : (
                        <span className="text-[#5E6A80]">No wallet</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-[13px] whitespace-nowrap text-[#5E6A80]">{shortDate(u.createdAt)} {new Date(u.createdAt).getFullYear()}</td>
                    <td className="py-3 pr-6 pl-3 text-right whitespace-nowrap">
                      <button onClick={() => setSelectedId(u.id)} className="inline-flex h-[34px] items-center rounded-md border border-[#C9D2E0] px-3 text-[13px] font-semibold text-[#1E3561] hover:bg-[#F5F7FB]">
                        Open
                      </button>
                    </td>
                  </tr>
                )
              })}
              {!loading && !rows.length && (
                <tr>
                  <td colSpan={7} className="px-6 py-14 text-center text-[#5E6A80]">
                    {users.length ? 'No members match. Try another name or number, or pick All.' : 'No members yet.'}
                  </td>
                </tr>
              )}
              {loading && (
                <tr>
                  <td colSpan={7} className="px-6 py-14 text-center text-[#5E6A80]">Loading members…</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E3E8F0] px-6 py-3.5 text-[13px] text-[#5E6A80]">
          <span>
            {shown.length ? `Showing ${(current * PAGE + 1).toLocaleString('en-NG')}–${Math.min(shown.length, current * PAGE + PAGE).toLocaleString('en-NG')} of ${shown.length.toLocaleString('en-NG')}` : 'Showing 0'}
          </span>
          <div className="flex gap-2">
            <button disabled={current === 0} onClick={() => setPage(current - 1)} className="h-[34px] rounded-md border border-[#C9D2E0] bg-white px-3.5 font-semibold text-[#1E3561] disabled:border-[#E3E8F0] disabled:text-[#8A95A8]">
              Previous
            </button>
            <button disabled={current >= pages - 1} onClick={() => setPage(current + 1)} className="h-[34px] rounded-md border border-[#C9D2E0] bg-white px-3.5 font-semibold text-[#1E3561] disabled:border-[#E3E8F0] disabled:text-[#8A95A8]">
              Next
            </button>
          </div>
        </div>
      </section>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1E3D]/60 p-4" onMouseDown={(e) => e.target === e.currentTarget && setSelectedId(null)}>
          <div role="dialog" aria-modal="true" aria-label={selected.fullName} className="w-full max-w-md rounded-lg bg-white p-7 shadow-2xl">
            <div className="mb-5 flex items-start gap-4">
              <span className={`${serif.className} flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#0F1E3D] text-2xl text-white`}>{selected.fullName.charAt(0)}</span>
              <div className="min-w-0 flex-1">
                <h2 className={`${serif.className} text-2xl font-medium`}>{selected.fullName}</h2>
                <p className="text-sm text-[#5E6A80]">{String(selected.phone || '').startsWith('nophone:') ? 'No phone yet' : selected.phone}</p>
              </div>
              <button onClick={() => setSelectedId(null)} aria-label="Close" className="-mt-1 -mr-2 rounded-md p-2 text-[#5E6A80] hover:bg-[#F2F4F8]">
                <X size={18} />
              </button>
            </div>
            <dl className="mb-6">
              {[
                ['Email', selected.email || 'Not given'],
                ['Account type', ROLE[selected.role] || 'Member'],
                ['Wallet balance', naira(selected.wallet?.balance || 0)],
                ['Total saved', naira(selected.wallet?.totalSaved || 0)],
                ['Trust score', `${Math.round(selected.trustScore || 0)} of 100`],
                ['KYC', selected.isVerified ? 'Verified' : 'Not verified'],
                ['Wallet', selected.wallet?.isLocked ? 'Locked' : selected.wallet ? 'Active' : 'No wallet'],
                ['Joined', new Date(selected.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 border-b border-[#EEF1F6] py-2.5 text-sm">
                  <dt className="text-[#5E6A80]">{k}</dt>
                  <dd className={`text-right font-semibold ${v === 'Locked' ? 'text-[#C8202A]' : v === 'Verified' ? 'text-[#0F7A4D]' : ''}`}>{v}</dd>
                </div>
              ))}
            </dl>
            <div className="flex flex-wrap gap-2.5">
              {!selected.isVerified && (
                <button
                  onClick={() => handleVerify(selected.id)}
                  disabled={busy === selected.id}
                  className="flex h-11 flex-1 items-center justify-center gap-2 rounded-md bg-[#1E3561] text-sm font-semibold text-white hover:bg-[#0F1E3D] disabled:opacity-50"
                >
                  {busy === selected.id && <Loader2 size={16} className="animate-spin" />} Verify member
                </button>
              )}
              {selected.wallet && (
                <button
                  onClick={() => setConfirmLock(selected)}
                  className={`flex h-11 flex-1 items-center justify-center gap-2 rounded-md text-sm font-semibold ${
                    selected.wallet.isLocked ? 'border border-[#C9D2E0] text-[#1E3561] hover:bg-[#F5F7FB]' : 'border border-[#E8B4B6] text-[#C8202A] hover:bg-[#FEF3F2]'
                  }`}
                >
                  {selected.wallet.isLocked ? <LockOpen size={16} /> : <Lock size={16} />}
                  {selected.wallet.isLocked ? 'Unlock wallet' : 'Lock wallet'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {confirmLock && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0F1E3D]/60 p-4">
          <div role="alertdialog" aria-modal="true" aria-label="Confirm" className="w-full max-w-sm rounded-lg bg-white p-6 shadow-2xl">
            <h2 className={`${serif.className} text-xl font-medium`}>
              {confirmLock.wallet?.isLocked ? `Unlock ${confirmLock.fullName}'s wallet?` : `Lock ${confirmLock.fullName}'s wallet?`}
            </h2>
            <p className="mt-2 text-sm text-[#5E6A80]">
              {confirmLock.wallet?.isLocked
                ? 'They can move money again straight away.'
                : 'They will not be able to move money until you unlock it. Their balance stays as it is.'}
            </p>
            <div className="mt-5 flex gap-2.5">
              <button onClick={() => setConfirmLock(null)} className="h-11 flex-1 rounded-md border border-[#C9D2E0] text-sm font-semibold text-[#2B3648] hover:bg-[#F2F4F8]">Cancel</button>
              <button
                onClick={() => handleLockWallet(confirmLock)}
                disabled={busy === confirmLock.id}
                className={`flex h-11 flex-1 items-center justify-center gap-2 rounded-md text-sm font-semibold text-white disabled:opacity-50 ${confirmLock.wallet?.isLocked ? 'bg-[#1E3561] hover:bg-[#0F1E3D]' : 'bg-[#C8202A] hover:bg-[#A51A22]'}`}
              >
                {busy === confirmLock.id && <Loader2 size={16} className="animate-spin" />}
                {confirmLock.wallet?.isLocked ? 'Unlock wallet' : 'Lock wallet'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
