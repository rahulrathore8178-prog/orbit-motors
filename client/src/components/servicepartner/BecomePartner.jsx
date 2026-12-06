import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon, PrimaryButton, GhostButton } from '../ui'
import { useCatalog } from '../../catalog'
import { riderApi, storeTokens } from './riderApi'
import { SHIFT_STARTS, shiftLabel } from '../../rider/riderUi'
import { isMobile, logError, sixDigits, tenDigits, toPhone, useCountdown } from './otp'

const EXPERIENCE = [
    { value: 0, label: 'Fresher (no experience)' },
    { value: 1, label: 'Less than 1 year' },
    { value: 2, label: '1 – 3 years' },
    { value: 4, label: '3 – 5 years' },
    { value: 6, label: '5+ years' },
]

const BENEFITS = [
    { icon: 'Star', title: 'Steady earnings', text: 'Get jobs near you and keep what you earn.' },
    { icon: 'Calendar', title: 'Flexible hours', text: 'Pick your 8 hour shift, take leave when you need.' },
    { icon: 'ShieldCheck', title: 'Backed by Orbit', text: 'We bring the customers, you bring the shine.' },
]

const initial = {
    name: '',
    phone: '',
    code: '',
    password: '',
    confirm: '',
    city: '',
    experience: '',
    shiftStart: 9,
    ecName: '',
    ecPhone: '',
    ecRelation: '',
}

const digits = (v) => v.replace(/\D/g, '').slice(0, 10)

// Validates the details step only. The phone is verified separately by OTP.
function validate(f) {
    const e = {}
    if (!f.name.trim()) e.name = 'Enter your full name'
    else if (f.name.trim().length > 80) e.name = 'Max 80 characters'

    if (f.password.length < 8) e.password = 'At least 8 characters'
    else if (!/[A-Za-z]/.test(f.password) || !/\d/.test(f.password)) e.password = 'Use letters and numbers'
    if (f.confirm !== f.password) e.confirm = 'Passwords do not match'

    if (!f.city) e.city = 'Select your city'
    if (f.experience === '') e.experience = 'Select your experience'

    // Emergency contact is optional, but if you start it, finish it.
    const anyEc = f.ecName || f.ecPhone || f.ecRelation
    if (anyEc) {
        if (!f.ecName.trim()) e.ecName = 'Enter contact name'
        if (!/^[6-9]\d{9}$/.test(f.ecPhone)) e.ecPhone = 'Enter a valid 10-digit number'
    }
    if (f.ecPhone && f.ecPhone === tenDigits(f.phone)) e.ecPhone = 'Use a different number from your own'
    return e
}

function Field({ label, icon, error, hint, children }) {
    return (
        <div>
            <label className="mb-1.5 block px-1 text-xs font-bold uppercase tracking-widest text-ink/60">{label}</label>
            <div
                className={`flex items-center gap-3 rounded-xl border bg-white/5 px-4 py-3.5 transition focus-within:border-teal-brand/60 ${error ? 'border-red-400/60' : 'border-white/10'
                    }`}
            >
                {icon && <Icon name={icon} className="h-5 w-5 shrink-0 text-teal-brand" />}
                {children}
            </div>
            {error ? (
                <p className="mt-1.5 px-1 text-xs font-medium text-red-400">{error}</p>
            ) : (
                hint && <p className="mt-1.5 px-1 text-xs text-ink/45">{hint}</p>
            )}
        </div>
    )
}

const inputCls = 'w-full bg-transparent text-[0.95rem] font-medium outline-none placeholder:text-ink/40'

function PasswordField({ value, onChange, ...props }) {
    const [show, setShow] = useState(false)
    return (
        <>
            <input type={show ? 'text' : 'password'} value={value} onChange={onChange} className={inputCls} {...props} />
            <button
                type="button"
                onClick={() => setShow((v) => !v)}
                className="shrink-0 text-xs font-semibold text-ink/60 hover:text-ink"
            >
                {show ? 'Hide' : 'Show'}
            </button>
        </>
    )
}

export default function BecomePartner() {
    const { cities } = useCatalog()
    const [step, setStep] = useState('phone') // 'phone' -> 'otp' -> 'details' -> done
    const [f, setF] = useState(initial)
    const [errors, setErrors] = useState({})
    const [busy, setBusy] = useState(false)
    const [serverError, setServerError] = useState('')
    const [notice, setNotice] = useState('')
    const [verificationToken, setVerificationToken] = useState('')
    const [omId, setOmId] = useState('')
    const [cooldown, startCooldown] = useCountdown()

    const set = (key, transform) => (e) => {
        const value = transform ? transform(e.target.value) : e.target.value
        setF((p) => ({ ...p, [key]: value }))
        if (errors[key]) setErrors((p) => ({ ...p, [key]: undefined }))
    }

    const sendOtp = async () => {
        if (!isMobile(f.phone)) return setErrors({ phone: 'Enter a valid 10-digit mobile number' })
        setErrors({})
        setBusy(true)
        setServerError('')
        try {
            const info = await riderApi.requestOtp(toPhone(f.phone), 'register')
            setStep('otp')
            startCooldown(info.resendAfterSeconds ?? 30)
            setNotice(`OTP sent to +91 ${tenDigits(f.phone)}.`)
        } catch (err) {
            logError('send registration otp failed', err)
            setServerError(err?.message || 'Could not send OTP. Please try again.')
        } finally {
            setBusy(false)
        }
    }

    const verifyOtp = async () => {
        if (f.code.length !== 6) return setErrors({ code: 'Enter the 6-digit OTP' })
        setErrors({})
        setBusy(true)
        setServerError('')
        try {
            const data = await riderApi.verifyRegistrationOtp(toPhone(f.phone), f.code)
            setVerificationToken(data.verificationToken)
            setNotice('')
            setStep('details')
        } catch (err) {
            logError('verify registration otp failed', err)
            setServerError(err?.message || 'Could not verify OTP. Please try again.')
        } finally {
            setBusy(false)
        }
    }

    const register = async () => {
        const errs = validate(f)
        setErrors(errs)
        if (Object.keys(errs).length) return

        setBusy(true)
        setServerError('')
        try {
            const hasEc = f.ecName.trim() || f.ecPhone
            const session = await riderApi.register({
                verificationToken,
                name: f.name.trim(),
                password: f.password,
                city: f.city,
                experienceYears: Number(f.experience),
                shiftStart: f.shiftStart,
                ...(hasEc && {
                    emergencyContact: {
                        name: f.ecName.trim(),
                        phone: toPhone(f.ecPhone),
                        relation: f.ecRelation.trim(),
                    },
                }),
            })
            storeTokens(session.tokens) // the partner is signed in; the dashboard picks this up
            setOmId(session.serviceman.staffId)
            setStep('done')
        } catch (err) {
            logError('registration failed', err)
            if (err?.status === 401) {
                // The 15 minute phone verification ran out; verify again.
                setStep('phone')
                setF((p) => ({ ...p, code: '' }))
            }
            setServerError(err?.message || 'Something went wrong. Please try again.')
        } finally {
            setBusy(false)
        }
    }

    const submit = (e) => {
        e.preventDefault()
        if (busy) return
        if (step === 'phone') return sendOtp()
        if (step === 'otp') return verifyOtp()
        return register()
    }

    const submitLabel = busy
        ? 'Please wait…'
        : step === 'phone'
            ? 'Send OTP'
            : step === 'otp'
                ? 'Verify OTP'
                : 'Create my account'

    return (
        <main>
            <section className="relative min-h-screen overflow-hidden pb-20 pt-32">
                <div className="absolute inset-0 -z-10">
                    <div className="absolute inset-0 bg-gradient-to-r from-[#070707] via-[#070707]/90 to-[#070707]/60" />
                    <div className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-[#070707] to-transparent" />
                    <div className="absolute -left-20 top-1/3 h-80 w-80 rounded-full bg-teal-brand/15 blur-3xl" />
                    <div className="absolute -right-20 top-10 h-72 w-72 rounded-full bg-teal-brand/10 blur-3xl" />
                </div>

                <div className="mx-auto grid max-w-[1480px] items-start gap-12 px-5 lg:grid-cols-[1fr_1fr] lg:px-10">
                    {/* Pitch */}
                    <div className="animate-fade-up lg:sticky lg:top-32">
                        <span className="glass mb-6 inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold uppercase tracking-widest text-teal-brand">
                            <Icon name="Sparkles" className="h-4 w-4" /> Join Orbit Motors
                        </span>
                        <h1 className="text-5xl font-extrabold leading-[1.08] tracking-tight sm:text-6xl">
                            Become a<br />
                            <span className="relative inline-block text-teal-brand">
                                service partner.
                                <svg
                                    viewBox="0 0 200 14"
                                    className="absolute -bottom-2 left-0 w-full text-teal-brand"
                                    fill="none"
                                    preserveAspectRatio="none"
                                >
                                    <path d="M2 9 C 50 2, 120 2, 198 8" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
                                </svg>
                            </span>
                        </h1>
                        <p className="mt-7 max-w-md text-lg leading-relaxed text-ink/70">
                            Wash cars at customers' doorsteps on your own schedule. Register in two minutes with just your mobile number.
                        </p>

                        <div className="mt-10 space-y-4">
                            {BENEFITS.map((b) => (
                                <div key={b.title} className="glass flex items-start gap-4 rounded-2xl p-4">
                                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-teal-brand/10">
                                        <Icon name={b.icon} className="h-5 w-5 text-teal-brand" />
                                    </span>
                                    <div>
                                        <h3 className="font-bold">{b.title}</h3>
                                        <p className="mt-0.5 text-sm text-ink/60">{b.text}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Form / success */}
                    <div className="animate-fade-up [animation-delay:0.15s] lg:justify-self-end lg:w-full lg:max-w-[560px]">
                        {step === 'done' ? (
                            <div className="glass-strong rounded-3xl p-8 text-center">
                                <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-teal-brand/15">
                                    <Icon name="Check" className="h-8 w-8 text-teal-brand" />
                                </span>
                                <h2 className="mt-5 text-2xl font-extrabold">You're in, {f.name.trim().split(' ')[0]}!</h2>
                                <p className="mt-3 text-ink/65">Save your OM ID. You can log in with it and your password, or with a phone OTP.</p>
                                <div className="mt-5 rounded-2xl border border-teal-brand/30 bg-teal-brand/10 px-4 py-3">
                                    <p className="text-xs uppercase tracking-wide text-ink/50">Your OM ID</p>
                                    <p className="mt-1 font-mono text-2xl font-extrabold tracking-wider text-teal-brand">{omId}</p>
                                </div>
                                <div className="mt-7 flex flex-col items-center gap-3">
                                    <PrimaryButton type="button" onClick={() => window.location.assign('/rider')}>
                                        Go to my dashboard <Icon name="ArrowRight" className="h-5 w-5" />
                                    </PrimaryButton>
                                    <Link to="/">
                                        <GhostButton>Back to home</GhostButton>
                                    </Link>
                                </div>
                            </div>
                        ) : (
                            <form onSubmit={submit} noValidate className="glass-strong rounded-3xl p-6 sm:p-7">
                                <h2 className="text-xl font-bold">Partner registration</h2>
                                <p className="mt-1 text-sm text-ink/55">
                                    {step === 'details' ? 'Number verified. Finish setting up your account.' : 'First, verify your mobile number.'}
                                </p>

                                <div className="mt-6 space-y-4">
                                    {step !== 'details' && (
                                        <Field
                                            label="Mobile number"
                                            error={errors.phone}
                                            hint="The OTP is printed in the server console for now."
                                        >
                                            <span className="text-[0.95rem] font-semibold text-ink/70">+91</span>
                                            <span className="h-5 w-px bg-white/15" />
                                            <input
                                                value={f.phone}
                                                onChange={set('phone', digits)}
                                                disabled={step === 'otp'}
                                                inputMode="numeric"
                                                placeholder="10-digit number"
                                                autoComplete="tel-national"
                                                className={`${inputCls} disabled:opacity-60`}
                                            />
                                        </Field>
                                    )}

                                    {step === 'otp' && (
                                        <>
                                            <Field label="6-digit OTP" icon="ShieldCheck" error={errors.code}>
                                                <input
                                                    value={f.code}
                                                    onChange={set('code', sixDigits)}
                                                    inputMode="numeric"
                                                    autoComplete="one-time-code"
                                                    placeholder="Enter OTP"
                                                    autoFocus
                                                    className={`${inputCls} font-mono tracking-[0.4em]`}
                                                />
                                            </Field>
                                            <div className="flex items-center justify-between px-1 text-sm">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setStep('phone')
                                                        setNotice('')
                                                        setServerError('')
                                                        setF((p) => ({ ...p, code: '' }))
                                                    }}
                                                    className="text-ink/60 hover:text-ink"
                                                >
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

                                    {step === 'details' && (
                                        <>
                                            <p className="flex items-center gap-2 rounded-xl border border-teal-brand/30 bg-teal-brand/10 px-4 py-3 text-sm font-semibold text-teal-brand">
                                                <Icon name="Check" className="h-4 w-4" /> +91 {tenDigits(f.phone)} verified
                                            </p>

                                            <Field label="Full name" icon="User" error={errors.name} hint="This is the name customers will see.">
                                                <input
                                                    value={f.name}
                                                    onChange={set('name')}
                                                    maxLength={80}
                                                    placeholder="e.g. Rahul Sharma"
                                                    autoComplete="name"
                                                    className={inputCls}
                                                />
                                            </Field>

                                            <div className="grid gap-4 sm:grid-cols-2">
                                                <Field label="City" icon="MapPin" error={errors.city}>
                                                    <select value={f.city} onChange={set('city')} className={`${inputCls} appearance-none`}>
                                                        <option value="" className="bg-[#121212]">
                                                            Select city
                                                        </option>
                                                        {cities.map((c) => (
                                                            <option key={c} value={c} className="bg-[#121212]">
                                                                {c}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </Field>

                                                <Field label="Experience" icon="Star" error={errors.experience}>
                                                    <select value={f.experience} onChange={set('experience')} className={`${inputCls} appearance-none`}>
                                                        <option value="" className="bg-[#121212]">
                                                            Select
                                                        </option>
                                                        {EXPERIENCE.map((o) => (
                                                            <option key={o.value} value={o.value} className="bg-[#121212]">
                                                                {o.label}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </Field>
                                            </div>

                                            <fieldset>
                                                <legend className="mb-1.5 px-1 text-xs font-bold uppercase tracking-widest text-ink/60">Your 8 hour shift</legend>
                                                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                                                    {SHIFT_STARTS.map((h) => (
                                                        <button
                                                            key={h}
                                                            type="button"
                                                            aria-pressed={f.shiftStart === h}
                                                            onClick={() => setF((p) => ({ ...p, shiftStart: h }))}
                                                            className={`min-h-12 rounded-xl border text-sm font-semibold transition ${f.shiftStart === h ? 'border-teal-brand bg-teal-brand text-black' : 'border-white/10 bg-white/5 hover:border-teal-brand/50'}`}
                                                        >
                                                            {shiftLabel(h)}
                                                        </button>
                                                    ))}
                                                </div>
                                                <p className="mt-1.5 px-1 text-xs text-ink/45">You can request a change later from your profile.</p>
                                            </fieldset>

                                            <Field label="Password" icon="ShieldCheck" error={errors.password} hint="At least 8 characters with a letter and a number.">
                                                <PasswordField
                                                    value={f.password}
                                                    onChange={set('password')}
                                                    placeholder="Create a password"
                                                    autoComplete="new-password"
                                                />
                                            </Field>
                                            <Field label="Confirm password" icon="ShieldCheck" error={errors.confirm}>
                                                <PasswordField
                                                    value={f.confirm}
                                                    onChange={set('confirm')}
                                                    placeholder="Repeat password"
                                                    autoComplete="new-password"
                                                />
                                            </Field>

                                            <div className="border-t border-white/10 pt-5">
                                                <h3 className="text-sm font-bold">
                                                    Emergency contact <span className="font-medium text-ink/45">(optional)</span>
                                                </h3>
                                                <div className="mt-4 space-y-4">
                                                    <Field label="Contact name" icon="User" error={errors.ecName}>
                                                        <input value={f.ecName} onChange={set('ecName')} placeholder="Name" className={inputCls} />
                                                    </Field>
                                                    <div className="grid gap-4 sm:grid-cols-2">
                                                        <Field label="Contact number" error={errors.ecPhone}>
                                                            <span className="text-[0.95rem] font-semibold text-ink/70">+91</span>
                                                            <span className="h-5 w-px bg-white/15" />
                                                            <input
                                                                value={f.ecPhone}
                                                                onChange={set('ecPhone', digits)}
                                                                inputMode="numeric"
                                                                placeholder="10-digit number"
                                                                className={inputCls}
                                                            />
                                                        </Field>
                                                        <Field label="Relation">
                                                            <input
                                                                value={f.ecRelation}
                                                                onChange={set('ecRelation')}
                                                                placeholder="e.g. Brother"
                                                                className={inputCls}
                                                            />
                                                        </Field>
                                                    </div>
                                                </div>
                                            </div>
                                        </>
                                    )}
                                </div>

                                {notice && !serverError && (
                                    <p className="mt-5 rounded-xl border border-teal-brand/30 bg-teal-brand/10 px-4 py-3 text-sm font-medium text-teal-brand">
                                        {notice}
                                    </p>
                                )}

                                {serverError && (
                                    <p className="mt-5 rounded-xl border border-red-400/40 bg-red-400/10 px-4 py-3 text-sm font-medium text-red-300">
                                        {serverError}
                                    </p>
                                )}

                                <PrimaryButton type="submit" className="mt-6 w-full" disabled={busy}>
                                    {submitLabel} <Icon name="ArrowRight" className="h-5 w-5" />
                                </PrimaryButton>
                                <p className="mt-4 text-center text-sm text-ink/60">
                                    Already a partner? <Link to="/rider/login" className="font-semibold text-teal-brand">Log in</Link>
                                </p>
                            </form>
                        )}
                    </div>
                </div>
            </section>
        </main>
    )
}