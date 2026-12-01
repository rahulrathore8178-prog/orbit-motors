import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon, PrimaryButton, GhostButton } from '../ui'
import { useCatalog } from '../../catalog'
import { api } from '../../api'

const EXPERIENCE = [
    { value: 0, label: 'Fresher (no experience)' },
    { value: 1, label: 'Less than 1 year' },
    { value: 2, label: '1 – 3 years' },
    { value: 4, label: '3 – 5 years' },
    { value: 6, label: '5+ years' },
]

const BENEFITS = [
    { icon: 'Star', title: 'Steady earnings', text: 'Get jobs near you and keep what you earn.' },
    { icon: 'Calendar', title: 'Flexible hours', text: 'Go active when you want, take leave when you need.' },
    { icon: 'ShieldCheck', title: 'Backed by Orbit', text: 'We bring the customers, you bring the shine.' },
]

const initial = {
    name: '',
    username: '',
    phone: '',
    password: '',
    confirm: '',
    city: '',
    experience: '',
    ecName: '',
    ecPhone: '',
    ecRelation: '',
}

const digits = (v) => v.replace(/\D/g, '').slice(0, 10)

function validate(f) {
    const e = {}
    if (!f.name.trim()) e.name = 'Enter your full name'
    else if (f.name.trim().length > 80) e.name = 'Max 80 characters'

    if (f.username.trim().length < 3) e.username = 'At least 3 characters'
    else if (f.username.trim().length > 30) e.username = 'Max 30 characters'

    if (!/^[6-9]\d{9}$/.test(f.phone)) e.phone = 'Enter a valid 10-digit mobile number'

    if (f.password.length < 8) e.password = 'At least 8 characters'
    if (f.confirm !== f.password) e.confirm = 'Passwords do not match'

    if (!f.city) e.city = 'Select your city'
    if (f.experience === '') e.experience = 'Select your experience'

    // Emergency contact is optional, but if you start it, finish it.
    const anyEc = f.ecName || f.ecPhone || f.ecRelation
    if (anyEc) {
        if (!f.ecName.trim()) e.ecName = 'Enter contact name'
        if (!/^[6-9]\d{9}$/.test(f.ecPhone)) e.ecPhone = 'Enter a valid 10-digit number'
    }
    if (f.ecPhone && f.ecPhone === f.phone) e.ecPhone = 'Use a different number from your own'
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

export default function BecomePartner() {
    const { cities } = useCatalog()
    const [f, setF] = useState(initial)
    const [errors, setErrors] = useState({})
    const [submitting, setSubmitting] = useState(false)
    const [serverError, setServerError] = useState('')
    const [done, setDone] = useState(false)

    const set = (key, transform) => (e) => {
        const value = transform ? transform(e.target.value) : e.target.value
        setF((p) => ({ ...p, [key]: value }))
        if (errors[key]) setErrors((p) => ({ ...p, [key]: undefined }))
    }

    const submit = async (e) => {
        e.preventDefault()
        if (submitting) return
        const errs = validate(f)
        setErrors(errs)
        if (Object.keys(errs).length) return

        setSubmitting(true)
        setServerError('')
        try {
            const hasEc = f.ecName.trim() || f.ecPhone
            await api.applyServicePartner({
                name: f.name.trim(),
                username: f.username.trim(),
                phone: `+91${f.phone}`,
                phoneVerified: false, // TODO: set via OTP step once phone verification is decided
                password: f.password,
                city: f.city,
                experienceYears: Number(f.experience),
                ...(hasEc && {
                    emergencyContact: {
                        name: f.ecName.trim(),
                        phone: `+91${f.ecPhone}`,
                        relation: f.ecRelation.trim(),
                    },
                }),
            })
            setDone(true)
        } catch (err) {
            setServerError(err?.message || 'Something went wrong. Please try again.')
        } finally {
            setSubmitting(false)
        }
    }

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
                            Wash cars at customers' doorsteps on your own schedule. Apply in two minutes and our team will get in touch.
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
                        {done ? (
                            <div className="glass-strong rounded-3xl p-8 text-center">
                                <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-teal-brand/15">
                                    <Icon name="Check" className="h-8 w-8 text-teal-brand" />
                                </span>
                                <h2 className="mt-5 text-2xl font-extrabold">Application received</h2>
                                <p className="mt-3 text-ink/65">
                                    Thanks, {f.name.trim().split(' ')[0]}! Our team will review your details and contact you on +91 {f.phone}.
                                </p>
                                <Link to="/" className="mt-7 inline-block">
                                    <GhostButton>Back to home</GhostButton>
                                </Link>
                            </div>
                        ) : (
                            <form onSubmit={submit} noValidate className="glass-strong rounded-3xl p-6 sm:p-7">
                                <h2 className="text-xl font-bold">Partner application</h2>
                                <p className="mt-1 text-sm text-ink/55">Fields marked with an account setup are used to sign in later.</p>

                                <div className="mt-6 space-y-4">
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

                                    <Field label="Username" icon="User" error={errors.username}>
                                        <input
                                            value={f.username}
                                            onChange={set('username')}
                                            maxLength={30}
                                            placeholder="Choose a username"
                                            autoComplete="username"
                                            className={inputCls}
                                        />
                                    </Field>

                                    <Field
                                        label="Mobile number"
                                        error={errors.phone}
                                        hint="We'll verify this number after you apply."
                                    >
                                        <span className="text-[0.95rem] font-semibold text-ink/70">+91</span>
                                        <span className="h-5 w-px bg-white/15" />
                                        <input
                                            value={f.phone}
                                            onChange={set('phone', digits)}
                                            inputMode="numeric"
                                            placeholder="10-digit number"
                                            autoComplete="tel-national"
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

                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <Field label="Password" icon="ShieldCheck" error={errors.password}>
                                            <input
                                                type="password"
                                                value={f.password}
                                                onChange={set('password')}
                                                placeholder="Min 8 characters"
                                                autoComplete="new-password"
                                                className={inputCls}
                                            />
                                        </Field>
                                        <Field label="Confirm password" icon="ShieldCheck" error={errors.confirm}>
                                            <input
                                                type="password"
                                                value={f.confirm}
                                                onChange={set('confirm')}
                                                placeholder="Repeat password"
                                                autoComplete="new-password"
                                                className={inputCls}
                                            />
                                        </Field>
                                    </div>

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
                                </div>

                                {serverError && (
                                    <p className="mt-5 rounded-xl border border-red-400/40 bg-red-400/10 px-4 py-3 text-sm font-medium text-red-300">
                                        {serverError}
                                    </p>
                                )}

                                <PrimaryButton type="submit" className="mt-6 w-full" disabled={submitting}>
                                    {submitting ? 'Submitting…' : 'Submit application'} <Icon name="ArrowRight" className="h-5 w-5" />
                                </PrimaryButton>
                                <p className="mt-4 text-center text-xs text-ink/45">
                                    By applying you agree to be contacted by the Orbit Motors team.
                                </p>
                            </form>
                        )}
                    </div>
                </div>
            </section>
        </main>
    )
}