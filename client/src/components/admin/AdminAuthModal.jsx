// src/components/AdminAuthModal.jsx
import { useEffect, useRef, useState } from 'react'
import { useAdminAuth } from './AdminAuthContext'

const inputCls =
    'mt-1.5 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-ink outline-none transition placeholder:text-ink/35 focus:border-teal-brand focus:ring-2 focus:ring-teal-brand/30'

function Field({ label, error, ...props }) {
    return (
        <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-ink/60">{label}</span>
            <input {...props} aria-invalid={!!error} className={inputCls} />
        </label>
    )
}

const EMPTY = { name: '', email: '', password: '', registrationCode: '' }

export default function AdminAuthModal({ open, onClose }) {
    const { login, register } = useAdminAuth()
    const [mode, setMode] = useState('login') // 'login' | 'register'
    const [form, setForm] = useState(EMPTY)
    const [showPw, setShowPw] = useState(false)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const firstField = useRef(null)

    const isLogin = mode === 'login'
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

    // Reset every time the modal opens.
    useEffect(() => {
        if (!open) return
        setMode('login')
        setForm(EMPTY)
        setError('')
        setShowPw(false)
    }, [open])

    // Focus the first field when opening or switching tabs.
    useEffect(() => {
        if (open) firstField.current?.focus()
    }, [open, mode])

    // Close on Escape and lock page scroll while open.
    useEffect(() => {
        if (!open) return
        const onKey = (e) => e.key === 'Escape' && !busy && onClose()
        document.addEventListener('keydown', onKey)
        const prev = document.body.style.overflow
        document.body.style.overflow = 'hidden'
        return () => {
            document.removeEventListener('keydown', onKey)
            document.body.style.overflow = prev
        }
    }, [open, busy, onClose])

    if (!open) return null

    const switchMode = (next) => {
        setMode(next)
        setError('')
    }

    async function submit(e) {
        e.preventDefault()
        if (busy) return
        setBusy(true)
        setError('')
        try {
            if (isLogin) await login({ email: form.email, password: form.password })
            else await register(form)
            onClose()
        } catch (err) {
            setError(err.message)
            console.error('Admin auth error:', err)
            console.error('Admin auth error:', err.data)
        } finally {
            setBusy(false)
        }
    }

    return (
        <div
            className="fixed inset-0 z-[100] grid place-items-center overflow-y-auto bg-black/70 px-4 py-8 backdrop-blur-sm"
            onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}
        >
            <div role="dialog" aria-modal="true" aria-label="Admin sign in" className="glass-strong w-full max-w-md rounded-3xl p-6 sm:p-8">
                <div className="flex items-start justify-between gap-4">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-widest text-teal-brand">Orbit Motors</p>
                        <h2 className="mt-1 text-2xl font-extrabold tracking-tight">Admin {isLogin ? 'sign in' : 'registration'}</h2>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={busy}
                        aria-label="Close"
                        className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-xl leading-none text-ink/60 transition hover:bg-white/10 hover:text-ink"
                    >
                        ×
                    </button>
                </div>

                <div className="mt-6 grid grid-cols-2 gap-1 rounded-full bg-white/5 p-1" role="tablist">
                    {[
                        ['login', 'Sign in'],
                        ['register', 'Create account'],
                    ].map(([key, label]) => (
                        <button
                            key={key}
                            type="button"
                            role="tab"
                            aria-selected={mode === key}
                            onClick={() => switchMode(key)}
                            className={`rounded-full px-4 py-2 text-sm font-semibold transition ${mode === key ? 'bg-teal-brand text-black' : 'text-ink/60 hover:text-ink'}`}
                        >
                            {label}
                        </button>
                    ))}
                </div>

                <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
                    {!isLogin && (
                        <Field label="Full name" value={form.name} onChange={set('name')} autoComplete="name" placeholder="Your name" required />
                    )}
                    <label className="block">
                        <span className="text-xs font-semibold uppercase tracking-wide text-ink/60">Email</span>
                        <input
                            ref={firstField}
                            type="email"
                            value={form.email}
                            onChange={set('email')}
                            autoComplete="email"
                            placeholder="you@orbitmotors.in"
                            required
                            className={inputCls}
                        />
                    </label>

                    <label className="block">
                        <span className="text-xs font-semibold uppercase tracking-wide text-ink/60">Password</span>
                        <div className="relative">
                            <input
                                type={showPw ? 'text' : 'password'}
                                value={form.password}
                                onChange={set('password')}
                                autoComplete={isLogin ? 'current-password' : 'new-password'}
                                placeholder={isLogin ? 'Your password' : 'At least 8 characters'}
                                required
                                className={`${inputCls} pr-16`}
                            />
                            <button
                                type="button"
                                onClick={() => setShowPw((v) => !v)}
                                className="absolute right-3 top-1/2 mt-[3px] -translate-y-1/2 text-xs font-semibold text-ink/60 hover:text-ink"
                            >
                                {showPw ? 'Hide' : 'Show'}
                            </button>
                        </div>
                    </label>

                    {!isLogin && (
                        <Field
                            label="Registration code"
                            type="password"
                            value={form.registrationCode}
                            onChange={set('registrationCode')}
                            autoComplete="off"
                            placeholder="Provided by the owner"
                            required
                        />
                    )}

                    {error && (
                        <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                            {error}
                        </p>
                    )}

                    <button
                        type="submit"
                        disabled={busy}
                        className="w-full rounded-full bg-teal-brand px-6 py-3 font-bold text-black transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {busy ? 'Please wait…' : isLogin ? 'Sign in' : 'Create admin account'}
                    </button>
                </form>

                <p className="mt-5 text-center text-sm text-ink/60">
                    {isLogin ? 'New admin?' : 'Already have an account?'}{' '}
                    <button type="button" onClick={() => switchMode(isLogin ? 'register' : 'login')} className="font-semibold text-teal-brand hover:underline">
                        {isLogin ? 'Create an account' : 'Sign in'}
                    </button>
                </p>
            </div>
        </div>
    )
}