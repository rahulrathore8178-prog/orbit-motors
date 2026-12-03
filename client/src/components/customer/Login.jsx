import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Icon, PrimaryButton } from '../ui'
import { useAuth } from '../../auth'
import { AuthShell, Field, inputCls } from './Fields'

const POINTS = [
    { icon: 'Lock', title: 'No passwords', text: 'Sign in with a one-time code sent to your phone.' },
    { icon: 'Car', title: 'Set up once', text: 'Save your cars and addresses, then book in a few taps.' },
    { icon: 'ShieldCheck', title: 'Only what we need', text: 'Your number is used to sign you in and to reach you about your wash.' },
]

function OtpInput({ value, onChange, onComplete, disabled }) {
    const refs = useRef([])

    // Focus the first box on mount and whenever the code is cleared.
    useEffect(() => {
        if (!value) refs.current[0]?.focus()
    }, [value])

    const handleChange = (i, raw) => {
        const d = raw.replace(/\D/g, '')
        if (!d) return
        const next = (value.slice(0, i) + d).slice(0, 6)
        onChange(next)
        refs.current[Math.min(next.length, 5)]?.focus()
        if (next.length === 6) onComplete(next)
    }

    const handleKey = (i, e) => {
        if (e.key !== 'Backspace') return
        e.preventDefault()
        if (value[i]) onChange(value.slice(0, i))
        else if (i > 0) {
            onChange(value.slice(0, i - 1))
            refs.current[i - 1]?.focus()
        }
    }

    return (
        <div className="flex justify-between gap-2 sm:gap-3">
            {Array.from({ length: 6 }, (_, i) => (
                <input
                    key={i}
                    ref={(el) => (refs.current[i] = el)}
                    value={value[i] ?? ''}
                    onChange={(e) => handleChange(i, e.target.value)}
                    onKeyDown={(e) => handleKey(i, e)}
                    onFocus={(e) => e.target.select()}
                    disabled={disabled}
                    inputMode="numeric"
                    autoComplete={i === 0 ? 'one-time-code' : 'off'}
                    aria-label={`Digit ${i + 1}`}
                    className="h-14 w-full min-w-0 rounded-xl border border-white/10 bg-white/5 text-center text-2xl font-extrabold outline-none transition focus:border-teal-brand focus:bg-teal-brand/10 focus:shadow-lg focus:shadow-teal-brand/20 disabled:opacity-50 sm:h-16"
                />
            ))}
        </div>
    )
}

export default function Login() {
    const { requestOtp, verifyOtp, staffLogin } = useAuth()
    const navigate = useNavigate()
    const { state } = useLocation()

    const [mode, setMode] = useState('otp') // 'otp' | 'staff'
    const [phone, setPhone] = useState('')
    const [code, setCode] = useState('')
    const [sent, setSent] = useState(false)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState(state?.notice ?? '')
    const [cooldown, setCooldown] = useState(0)
    const [staff, setStaff] = useState({ email: '', password: '' })

    useEffect(() => {
        if (cooldown <= 0) return
        const t = setTimeout(() => setCooldown((c) => c - 1), 1000)
        return () => clearTimeout(t)
    }, [cooldown])

    const phoneOk = /^[6-9]\d{9}$/.test(phone)

    const send = async () => {
        if (!phoneOk || busy) return
        setBusy(true)
        setError('')
        try {
            const r = await requestOtp(phone)
            setSent(true)
            setCode('')
            setCooldown(r.resendIn ?? 30)
        } catch (e) {
            setError(e.message)
        } finally {
            setBusy(false)
        }
    }

    const verify = async (c = code) => {
        if (c.length !== 6 || busy) return
        setBusy(true)
        setError('')
        try {
            const r = await verifyOtp(phone, c)
            navigate(r.isNew ? '/register' : '/home', { replace: true })
        } catch (e) {
            setError(e.message)
            setCode('')
            setBusy(false)
        }
    }

    const submitStaff = async (e) => {
        e.preventDefault()
        if (busy) return
        setBusy(true)
        setError('')
        try {
            await staffLogin(staff)
            navigate('/admin', { replace: true })
        } catch (err) {
            setError(err.message)
            setBusy(false)
        }
    }

    const changeNumber = () => {
        setSent(false)
        setCode('')
        setError('')
    }

    const switchMode = () => {
        setMode((m) => (m === 'otp' ? 'staff' : 'otp'))
        setError('')
        setBusy(false)
    }

    return (
        <AuthShell
            title="Your car wash, at your door."
            text="Sign in with your mobile number. New here? We'll set up your account in under a minute, and you'll never type your car details again."
            points={POINTS}
        >
            <div className="glass-strong rounded-3xl p-6 sm:p-8">
                {mode === 'otp' ? (
                    !sent ? (
                        <>
                            <h2 className="text-2xl font-extrabold">Sign in or create an account</h2>
                            <p className="mt-1.5 text-sm text-ink/60">Enter your mobile number and we'll text you a code.</p>

                            <div className="mt-6">
                                <Field label="Mobile number">
                                    <span className="text-[0.95rem] font-semibold text-ink/70">+91</span>
                                    <span className="h-5 w-px bg-white/15" />
                                    <input
                                        value={phone}
                                        onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                                        onKeyDown={(e) => e.key === 'Enter' && send()}
                                        inputMode="numeric"
                                        placeholder="10-digit number"
                                        autoComplete="tel-national"
                                        autoFocus
                                        className={inputCls}
                                    />
                                </Field>
                            </div>

                            {error && <p role="alert" className="mt-4 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</p>}

                            <PrimaryButton className="mt-6 w-full" onClick={send} disabled={!phoneOk || busy}>
                                {busy ? 'Sending code…' : 'Send code'} <Icon name="ArrowRight" className="h-5 w-5" />
                            </PrimaryButton>
                        </>
                    ) : (
                        <>
                            <button onClick={changeNumber} className="-ml-2 mb-4 inline-flex items-center gap-1 rounded-full px-2 py-1 text-sm font-semibold text-ink/60 transition hover:bg-white/10">
                                <Icon name="ChevronLeft" className="h-4 w-4" /> Change number
                            </button>
                            <h2 className="text-2xl font-extrabold">Enter the 6-digit code</h2>
                            <p className="mt-1.5 text-sm text-ink/60">
                                We sent it to <b className="text-ink">+91 {phone.slice(0, 5)} {phone.slice(5)}</b>.
                            </p>

                            <div className="mt-6">
                                <OtpInput value={code} onChange={setCode} onComplete={verify} disabled={busy} />
                            </div>

                            {import.meta.env.DEV && (
                                <p className="mt-3 text-xs text-ink/45">Dev mode: the code is printed in the server console.</p>
                            )}
                            {error && <p role="alert" className="mt-4 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</p>}

                            <PrimaryButton className="mt-6 w-full" onClick={() => verify()} disabled={code.length !== 6 || busy}>
                                {busy ? 'Checking…' : 'Verify and continue'} <Icon name="ArrowRight" className="h-5 w-5" />
                            </PrimaryButton>

                            <p className="mt-5 text-center text-sm text-ink/60">
                                Didn't get it?{' '}
                                {cooldown > 0 ? (
                                    <span className="text-ink/45">Resend in {cooldown}s</span>
                                ) : (
                                    <button onClick={send} disabled={busy} className="font-semibold text-teal-brand hover:underline disabled:opacity-50">
                                        Send a new code
                                    </button>
                                )}
                            </p>
                        </>
                    )
                ) : (
                    <form onSubmit={submitStaff}>
                        <h2 className="text-2xl font-extrabold">Staff sign in</h2>
                        <p className="mt-1.5 text-sm text-ink/60">For the Orbit Motors team.</p>
                        <div className="mt-6 space-y-4">
                            <Field label="Email" icon="Mail">
                                <input required type="email" autoComplete="email" value={staff.email} onChange={(e) => setStaff((s) => ({ ...s, email: e.target.value }))} placeholder="you@orbitmotors.in" className={inputCls} />
                            </Field>
                            <Field label="Password" icon="Lock">
                                <input required type="password" autoComplete="current-password" value={staff.password} onChange={(e) => setStaff((s) => ({ ...s, password: e.target.value }))} placeholder="Password" className={inputCls} />
                            </Field>
                        </div>
                        {error && <p role="alert" className="mt-4 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</p>}
                        <PrimaryButton type="submit" className="mt-6 w-full" disabled={busy}>
                            {busy ? 'Signing in…' : 'Sign in'}
                        </PrimaryButton>
                    </form>
                )}

                <div className="mt-6 border-t border-white/10 pt-5 text-center text-xs text-ink/45">
                    {mode === 'otp' ? (
                        <>
                            <p>
                                New to Orbit Motors?{' '}
                                <Link to="/register" className="font-semibold text-ink/70 hover:text-teal-brand hover:underline">
                                    Register
                                </Link>
                            </p>
                            <p className="mt-2">
                                Team member?{' '}
                                <button onClick={switchMode} className="font-semibold text-ink/70 hover:text-teal-brand hover:underline">
                                    Staff sign in
                                </button>
                            </p>
                        </>
                    ) : (
                        <p>
                            Not staff?{' '}
                            <button onClick={switchMode} className="font-semibold text-ink/70 hover:text-teal-brand hover:underline">
                                Customer sign in
                            </button>
                        </p>
                    )}
                </div>
            </div>
        </AuthShell>
    )
}