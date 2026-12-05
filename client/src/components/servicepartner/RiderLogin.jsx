import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Droplet } from 'lucide-react'
import { PrimaryButton } from '../ui'
import { useRider } from '../../rider/RiderAuth'
import { riderApi } from './riderApi'
import { isMobile, logError, sixDigits, tenDigits, toPhone, useCountdown } from './otp'
import { Card, Field, Notice, inputCls } from '../../rider/riderUi'

export function RiderShell({ title, subtitle, children }) {
    return (
        <main className="px-safe mx-auto grid min-h-app max-w-md content-center gap-6 py-[max(2.5rem,env(safe-area-inset-top))] pb-[max(2.5rem,env(safe-area-inset-bottom))]">
            <div className="text-center">
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-teal-brand/15">
                    <Droplet className="h-8 w-8 fill-teal-brand text-teal-glow" strokeWidth={1.6} />
                </span>
                <p className="mt-3 text-xs font-bold uppercase tracking-[0.25em] text-teal-brand">Orbit Motors · Partner</p>
                <h1 className="mt-2 text-2xl font-extrabold">{title}</h1>
                {subtitle && <p className="mt-1 text-sm text-ink/60">{subtitle}</p>}
            </div>
            <Card>{children}</Card>
        </main>
    )
}

const MODES = [
    ['otp', 'Phone OTP'],
    ['password', 'OM ID & password'],
]

function PasswordInput({ value, onChange, autoComplete, placeholder }) {
    const [show, setShow] = useState(false)
    return (
        <div className="relative">
            <input
                type={show ? 'text' : 'password'}
                value={value}
                onChange={onChange}
                autoComplete={autoComplete}
                placeholder={placeholder}
                required
                className={`${inputCls} pr-16`}
            />
            <button
                type="button"
                onClick={() => setShow((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-ink/60 hover:text-ink"
            >
                {show ? 'Hide' : 'Show'}
            </button>
        </div>
    )
}

export default function RiderLogin() {
    const { serviceman, acceptSession } = useRider()
    const navigate = useNavigate()
    const [mode, setMode] = useState('otp') // 'otp' | 'password' | 'reset'
    const [form, setForm] = useState({ phone: '', code: '', staffId: '', password: '', newPassword: '' })
    const [otpSent, setOtpSent] = useState(false)
    const [error, setError] = useState('')
    const [notice, setNotice] = useState('')
    const [busy, setBusy] = useState(false)
    const [cooldown, startCooldown] = useCountdown()

    if (serviceman) return <Navigate to="/rider" replace />

    const set = (key, clean) => (e) => setForm((f) => ({ ...f, [key]: clean ? clean(e.target.value) : e.target.value }))
    const usesOtp = mode === 'otp' || mode === 'reset'

    const switchMode = (next) => {
        setMode(next)
        setOtpSent(false)
        setForm((f) => ({ ...f, code: '', password: '', newPassword: '' }))
        setError('')
        setNotice('')
    }

    const sendOtp = async () => {
        if (!isMobile(form.phone)) return setError('Enter a valid 10-digit mobile number')
        setBusy(true)
        setError('')
        setNotice('')
        try {
            const info = await riderApi.requestOtp(toPhone(form.phone), mode === 'reset' ? 'reset_password' : 'login')
            setOtpSent(true)
            startCooldown(info.resendAfterSeconds ?? 30)
            setNotice(`OTP sent to +91 ${tenDigits(form.phone)}.`)
        } catch (err) {
            logError('send login otp failed', err)
            setError(err.message)
        } finally {
            setBusy(false)
        }
    }

    const submit = async (e) => {
        e.preventDefault()
        if (busy) return
        if (usesOtp && !otpSent) return sendOtp()

        setBusy(true)
        setError('')
        setNotice('')
        try {
            if (mode === 'reset') {
                await riderApi.resetPassword({ phone: toPhone(form.phone), code: form.code, newPassword: form.newPassword })
                switchMode('password')
                setNotice('Password reset. Log in with your OM ID and new password.')
                return
            }
            const session =
                mode === 'otp'
                    ? await riderApi.loginOtp(toPhone(form.phone), form.code)
                    : await riderApi.login({ staffId: form.staffId, password: form.password })
            acceptSession(session)
            navigate('/rider', { replace: true })
        } catch (err) {
            logError(`${mode} login failed`, err)
            setError(err.message)
        } finally {
            setBusy(false)
        }
    }

    const buttonLabel = busy
        ? 'Please wait…'
        : usesOtp && !otpSent
            ? 'Send OTP'
            : mode === 'reset'
                ? 'Reset password'
                : mode === 'otp'
                    ? 'Verify & log in'
                    : 'Log in'

    return (
        <RiderShell
            title={mode === 'reset' ? 'Reset password' : 'Partner login'}
            subtitle={mode === 'reset' ? 'Verify your number to set a new password' : "Sign in to see today's jobs"}
        >
            {mode !== 'reset' && (
                <div className="mb-5 grid grid-cols-2 gap-1 rounded-full bg-white/5 p-1">
                    {MODES.map(([key, label]) => (
                        <button
                            key={key}
                            type="button"
                            onClick={() => switchMode(key)}
                            className={`rounded-full py-2 text-sm font-semibold transition ${mode === key ? 'bg-teal-brand text-black' : 'text-ink/60 hover:text-ink'}`}
                        >
                            {label}
                        </button>
                    ))}
                </div>
            )}

            <form onSubmit={submit} className="space-y-4">
                {mode === 'password' && (
                    <>
                        <Field label="OM ID">
                            <input
                                value={form.staffId}
                                onChange={set('staffId')}
                                placeholder="OM-SM-1001"
                                autoCapitalize="characters"
                                autoComplete="username"
                                required
                                className={inputCls}
                            />
                        </Field>
                        <Field label="Password">
                            <PasswordInput value={form.password} onChange={set('password')} autoComplete="current-password" />
                        </Field>
                    </>
                )}

                {usesOtp && (
                    <>
                        <Field label="Mobile number" hint="The OTP is printed in the server console for now.">
                            <input
                                type="tel"
                                inputMode="numeric"
                                value={form.phone}
                                onChange={set('phone', tenDigits)}
                                disabled={otpSent}
                                placeholder="98765 43210"
                                autoComplete="tel-national"
                                required
                                className={`${inputCls} disabled:opacity-60`}
                            />
                        </Field>

                        {otpSent && (
                            <>
                                <Field label="6-digit OTP">
                                    <input
                                        value={form.code}
                                        onChange={set('code', sixDigits)}
                                        inputMode="numeric"
                                        autoComplete="one-time-code"
                                        placeholder="______"
                                        autoFocus
                                        required
                                        className={`${inputCls} text-center font-mono text-lg tracking-[0.5em]`}
                                    />
                                </Field>
                                <div className="flex items-center justify-between text-sm">
                                    <button type="button" onClick={() => setOtpSent(false)} className="text-ink/60 hover:text-ink">
                                        Change number
                                    </button>
                                    <button
                                        type="button"
                                        onClick={sendOtp}
                                        disabled={cooldown > 0 || busy}
                                        className="font-semibold text-teal-brand disabled:text-ink/40"
                                    >
                                        {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
                                    </button>
                                </div>
                            </>
                        )}

                        {mode === 'reset' && otpSent && (
                            <Field label="New password" hint="At least 8 characters with a letter and a number">
                                <PasswordInput value={form.newPassword} onChange={set('newPassword')} autoComplete="new-password" />
                            </Field>
                        )}
                    </>
                )}

                <Notice>{error}</Notice>
                <Notice kind="success">{notice}</Notice>

                <PrimaryButton type="submit" disabled={busy} className="w-full">
                    {buttonLabel}
                </PrimaryButton>
            </form>

            <div className="mt-5 flex items-center justify-between text-sm">
                {mode === 'reset' ? (
                    <button type="button" onClick={() => switchMode('password')} className="font-semibold text-teal-brand">
                        Back to log in
                    </button>
                ) : (
                    <button type="button" onClick={() => switchMode('reset')} className="font-semibold text-teal-brand">
                        Forgot password?
                    </button>
                )}
                <Link to="/become-a-service-partner" className="text-ink/60 hover:text-ink">
                    New partner? Apply
                </Link>
            </div>
        </RiderShell>
    )
}