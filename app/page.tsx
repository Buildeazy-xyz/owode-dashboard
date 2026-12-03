'use client'
import { FormEvent, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { Source_Serif_4 } from 'next/font/google'
import { Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react'
import { adminAPI } from '../lib/api'

const serif = Source_Serif_4({ subsets: ['latin'], axes: ['opsz'], display: 'swap' })

// Engraved rosette behind the card, the way banknotes and cheques are printed.
// Drawn on a canvas in the browser so the page itself stays light.
function Rosette() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const draw = () => {
      const w = window.innerWidth, h = window.innerHeight, dpr = Math.min(2, window.devicePixelRatio || 1)
      c.width = w * dpr
      c.height = h * dpr
      const g = c.getContext('2d')
      if (!g) return
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.clearRect(0, 0, w, h)
      const cx = w / 2, cy = h / 2, sc = Math.max(w, h) / 1150
      const ring = (base: number, amp: number, lobes: number, phase: number, color: string) => {
        g.beginPath()
        for (let i = 0; i <= 1200; i++) {
          const t = (i / 1200) * Math.PI * 2
          const r = (base + amp * Math.sin(lobes * t + phase)) * sc
          const x = cx + r * Math.cos(t), y = cy + r * Math.sin(t)
          if (i) g.lineTo(x, y)
          else g.moveTo(x, y)
        }
        g.strokeStyle = color
        g.lineWidth = 1
        g.stroke()
      }
      for (let k = 0; k < 44; k++) ring(140 + k * 9, 7 + 4 * Math.sin((k / 44) * Math.PI), 36, k * 0.085, 'rgba(143,166,214,0.11)')
      for (let k = 0; k < 30; k++) ring(300 + k * 10, 15, 22, -k * 0.11, 'rgba(143,166,214,0.07)')
    }
    draw()
    window.addEventListener('resize', draw)
    return () => window.removeEventListener('resize', draw)
  }, [])
  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />
}

// Today's place on a 31-box Àjọ card, in Lagos. Empty on the server, filled after load.
const noop = () => () => {}
const lagosDayOfMonth = () => Number(new Date().toLocaleDateString('en-GB', { day: 'numeric', timeZone: 'Africa/Lagos' }))

export default function LoginPage() {
  const router = useRouter()
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [otpStep, setOtpStep] = useState(false)
  const [otpCode, setOtpCode] = useState('')
  const [pendingUserId, setPendingUserId] = useState('')
  const today = useSyncExternalStore(noop, lagosDayOfMonth, () => 0)

  const finish = (user: { role?: string }, token: string) => {
    localStorage.setItem('owode_admin_token', token)
    localStorage.setItem('owode_admin_user', JSON.stringify(user))
    router.push('/dashboard')
  }

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault()
    if (!phone.trim() || !password) {
      setError('Enter your phone number and password.')
      return
    }
    try {
      setLoading(true)
      setError('')
      const response = await adminAPI.login(phone.trim(), password)

      // Admins receive a code by SMS before a token is issued.
      if (response.data.requiresOtp) {
        setPendingUserId(response.data.userId)
        setOtpStep(true)
        return
      }

      const { user, token } = response.data.data
      if (user.role !== 'ADMIN') {
        setError('This account is not an admin account.')
        return
      }
      finish(user, token)
    } catch (err) {
      const e2 = err as { response?: { data?: { message?: string } } }
      setError(e2.response?.data?.message || 'Sign-in failed. Check your details and try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault()
    if (otpCode.length < 6) {
      setError('Enter the 6-digit code from the SMS.')
      return
    }
    try {
      setLoading(true)
      setError('')
      const response = await adminAPI.verifyOtp(pendingUserId, otpCode)
      const { user, token } = response.data.data
      finish(user, token)
    } catch (err) {
      const e2 = err as { response?: { data?: { message?: string } } }
      setError(e2.response?.data?.message || 'That code did not work. Try again.')
    } finally {
      setLoading(false)
    }
  }

  const backToSignIn = () => {
    setOtpStep(false)
    setOtpCode('')
    setError('')
  }

  const digits = phone.replace(/\D/g, '')
  const input =
    'w-full h-12 rounded-md border border-[#C9D2E0] bg-white px-4 text-[16px] text-[#18233A] placeholder:text-[#9AA4B5] outline-none transition focus:border-[#344A7B] focus:ring-2 focus:ring-[#344A7B]/20'

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#0F1E3D] font-sans flex flex-col items-center justify-center px-4 py-10">
      <Rosette />

      <div className="relative w-full max-w-[460px]">
        <div className="bg-white p-2.5 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.6)]">
          <div className="border border-[#344A7B]/40 p-[3px]">
            <div className="border border-[#344A7B]/20 px-7 pt-8 pb-7 sm:px-10">
              <Image src="/owode-logo-clear.png" alt="OWODE Digital Services Limited, Alàjọ Àgbáyé" width={640} height={195} priority className="mx-auto h-auto w-[250px]" />
              <div className="mx-auto mt-6 mb-6 h-[2px] w-10 bg-[#E1262D]" />

              {otpStep ? (
                <form onSubmit={handleVerifyOtp} noValidate>
                  <h1 className={`${serif.className} text-center text-[32px] font-medium leading-tight text-[#18233A]`}>Check your phone</h1>
                  <p className="mt-2 text-center text-[15px] leading-relaxed text-[#5E6A80]">
                    We sent a 6-digit code by SMS{digits.length >= 4 ? ` to the number ending ${digits.slice(-4)}` : ''}.
                  </p>

                  {error && <ErrorLine>{error}</ErrorLine>}

                  <label htmlFor="otp" className="mt-7 block text-[13px] font-semibold text-[#18233A]">Code</label>
                  <input
                    id="otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    autoFocus
                    maxLength={6}
                    placeholder="••••••"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className={`${input} mt-2 h-14 text-center text-[26px] tracking-[0.5em] ${serif.className}`}
                  />

                  <button type="submit" disabled={loading} className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-md bg-[#344A7B] text-[15px] font-semibold text-white transition hover:bg-[#283B66] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#344A7B]">
                    {loading && <Loader2 size={17} className="animate-spin" />}
                    {loading ? 'Checking…' : 'Verify code'}
                  </button>
                  <p className="mt-5 text-center text-[13px] text-[#5E6A80]">
                    No SMS after a minute?{' '}
                    <button type="button" onClick={backToSignIn} className="font-semibold text-[#344A7B] underline underline-offset-4 hover:text-[#18233A]">
                      Sign in again
                    </button>{' '}
                    for a new code.
                  </p>
                </form>
              ) : (
                <form onSubmit={handleLogin} noValidate>
                  <h1 className={`${serif.className} text-center text-[32px] font-medium leading-tight text-[#18233A]`}>Admin sign-in</h1>
                  <p className="mt-2 text-center text-[15px] leading-relaxed text-[#5E6A80]">For OWODE staff. Use the phone number and password on your admin account.</p>

                  {error && <ErrorLine>{error}</ErrorLine>}

                  <label htmlFor="phone" className="mt-7 block text-[13px] font-semibold text-[#18233A]">Phone number</label>
                  <input
                    id="phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="username"
                    placeholder="08012345678"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className={`${input} mt-2`}
                  />

                  <label htmlFor="password" className="mt-5 block text-[13px] font-semibold text-[#18233A]">Password</label>
                  <div className="relative mt-2">
                    <input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="Your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className={`${input} pr-12`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded text-[#5E6A80] hover:text-[#18233A] focus-visible:outline-2 focus-visible:outline-[#344A7B]"
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>

                  <button type="submit" disabled={loading} className="mt-7 flex h-12 w-full items-center justify-center gap-2 rounded-md bg-[#344A7B] text-[15px] font-semibold text-white transition hover:bg-[#283B66] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#344A7B]">
                    {loading && <Loader2 size={17} className="animate-spin" />}
                    {loading ? 'Signing in…' : 'Sign in'}
                  </button>
                </form>
              )}

              <div aria-hidden="true" className="mx-auto mt-8 grid max-w-[340px] grid-cols-[repeat(31,minmax(0,1fr))] gap-[3px]">
                {Array.from({ length: 31 }, (_, i) => {
                  const d = i + 1
                  const cls = d === today ? 'bg-[#E1262D] border-[#E1262D]' : d < today ? 'bg-[#344A7B] border-[#344A7B]' : 'border-[#344A7B]/30'
                  return <span key={i} className={`aspect-square border ${cls}`} />
                })}
              </div>
            </div>
          </div>
        </div>

        <p className="mt-6 text-center text-[13px] leading-relaxed text-[#A9B8D6]">
          <ShieldCheck size={15} className="mr-1.5 inline-block align-[-3px]" />
          OWODE Digital Services Limited (RC 8569061). Authorised staff only.
        </p>
      </div>
    </main>
  )
}

function ErrorLine({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="mt-5 border-l-[3px] border-[#B42318] bg-[#FEF3F2] px-4 py-3 text-[14px] text-[#912018]">
      {children}
    </p>
  )
}
