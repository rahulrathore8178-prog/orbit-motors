import { useEffect, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { Icon } from '../ui'
import { useAuth } from '../../auth'
import { AuthShell } from './Fields'

const POINTS = [
    { icon: 'Lock', title: 'No passwords, no codes', text: 'Sign in securely with the Google account you already use.' },
    { icon: 'Car', title: 'Set up once', text: 'Save your cars and addresses, then book in a few taps.' },
    { icon: 'ShieldCheck', title: 'Only what we need', text: 'We use your Google name and email to create your account. Nothing else.' },
]

const GOOGLE_ERRORS = {
    google_denied: 'Google sign-in was cancelled. Try again whenever you are ready.',
    google_failed: 'Google sign-in did not work. Please try again.',
    google_unverified: 'Your Google email is not verified, so we cannot use it.',
    google_session: 'Your sign-in expired or cookies are blocked. Please try again.',
    google_config: 'Google sign-in is not set up correctly on the server. Please try again later.',
    google_disabled: 'Google sign-in is not available right now. Please try again later.',
    staff_account: 'That email belongs to a staff account. Please use a different Google account.',
}

function GoogleIcon({ className }) {
    return (
        <svg viewBox="0 0 48 48" aria-hidden="true" className={className}>
            <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
            <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z" />
            <path fill="#FBBC05" d="M10.5 28.7c-.5-1.5-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z" />
            <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
        </svg>
    )
}

/** Shared by Login and Register so the Google button looks and behaves the same everywhere. */
export function GoogleButton({ onClick, busy }) {
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={busy}
            className="group flex w-full items-center justify-center gap-3 rounded-2xl bg-white px-5 py-4 text-[1.02rem] font-bold text-neutral-900 shadow-lg shadow-black/30 transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-teal-brand/20 active:translate-y-0 disabled:cursor-wait disabled:opacity-70 disabled:hover:translate-y-0"
        >
            {busy ? (
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-neutral-300 border-t-neutral-900" />
            ) : (
                <GoogleIcon className="h-5 w-5" />
            )}
            {busy ? 'Opening Google…' : 'Continue with Google'}
        </button>
    )
}

/** Google's sign-in page is a full-page redirect, so "busy" must reset if the customer comes back with the Back button. */
export function useGoogleStart() {
    const { googleLogin } = useAuth()
    const [busy, setBusy] = useState(false)
    useEffect(() => {
        const reset = (e) => e.persisted && setBusy(false)
        window.addEventListener('pageshow', reset)
        return () => window.removeEventListener('pageshow', reset)
    }, [])
    return {
        busy,
        start: () => {
            if (busy) return
            setBusy(true)
            googleLogin()
        },
    }
}

export default function Login() {
    const [params] = useSearchParams()
    const { state } = useLocation()
    const { busy, start } = useGoogleStart()
    const code = params.get('error')
    const error = state?.notice ?? (code ? GOOGLE_ERRORS[code] ?? 'Something went wrong. Please try again.' : '')
    const detail = code ? params.get('detail') : '' // only present outside production

    return (
        <AuthShell
            title="Your car wash, at your door."
            text="Continue with Google to sign in or create your account. It takes under a minute, and you will never type your car details again."
            points={POINTS}
        >
            <div className="glass-strong rounded-3xl p-6 sm:p-8">
                <span className="grid h-14 w-14 place-items-center rounded-2xl bg-teal-brand/10 ring-1 ring-teal-brand/30">
                    <Icon name="Car" className="h-7 w-7 text-teal-brand" />
                </span>
                <h2 className="mt-5 text-2xl font-extrabold">Welcome to Orbit Motors</h2>
                <p className="mt-1.5 text-sm text-ink/60">Sign in or create an account with one tap.</p>

                {error && (
                    <p role="alert" className="mt-5 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                        {error}
                        {detail && <span className="mt-1 block break-words font-mono text-xs text-red-300/70">{detail}</span>}
                    </p>
                )}

                <div className="mt-6">
                    <GoogleButton onClick={start} busy={busy} />
                </div>

                <p className="mt-5 flex items-center justify-center gap-2 text-center text-xs text-ink/45">
                    <Icon name="ShieldCheck" className="h-4 w-4 text-teal-brand" />
                    Secured by Google. We never see your Google password.
                </p>
            </div>
        </AuthShell>
    )
}