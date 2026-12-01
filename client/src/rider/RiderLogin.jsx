import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Droplet } from 'lucide-react'
import { PrimaryButton } from '../components/ui'
import { useRider } from './RiderAuth'
import { riderApi } from './riderApi'
import { OTP_DEV_MODE, idTokenFor } from './otp'
import { Card, Field, Notice, inputCls } from './riderUi'

export function RiderShell({ title, subtitle, children }) {
  return (
    <main className="px-safe mx-auto grid min-h-app max-w-md content-center gap-6 py-[max(2.5rem,env(safe-area-inset-top))] pb-[max(2.5rem,env(safe-area-inset-bottom))]">
      <div className="text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-teal-brand/15">
          <Droplet className="h-8 w-8 fill-teal-brand text-teal-glow" strokeWidth={1.6} />
        </span>
        <p className="mt-3 text-xs font-bold uppercase tracking-[0.25em] text-teal-brand">Orbit Motors · Rider</p>
        <h1 className="mt-2 text-2xl font-extrabold">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink/60">{subtitle}</p>}
      </div>
      <Card>{children}</Card>
    </main>
  )
}

const MODES = [
  ['password', 'ID & password'],
  ['otp', 'Phone OTP'],
]

export default function RiderLogin() {
  const { serviceman, acceptSession } = useRider()
  const navigate = useNavigate()
  const [mode, setMode] = useState('password')
  const [form, setForm] = useState({ staffId: '', password: '', phone: '', newPassword: '' })
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  if (serviceman) return <Navigate to="/rider" replace />

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (mode === 'reset') {
        await riderApi.resetPassword({ idToken: idTokenFor(form.phone), newPassword: form.newPassword })
        setNotice('Password reset. Log in with your new password.')
        setMode('password')
        return
      }
      const session =
        mode === 'otp'
          ? await riderApi.loginOtp({ idToken: idTokenFor(form.phone) })
          : await riderApi.login({ staffId: form.staffId, password: form.password })
      acceptSession(session)
      navigate('/rider', { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const switchMode = (next) => {
    setMode(next)
    setError('')
    setNotice('')
  }

  return (
    <RiderShell title={mode === 'reset' ? 'Reset password' : 'Welcome back'} subtitle="Sign in to see today's jobs">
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
            <Field label="Serviceman ID">
              <input value={form.staffId} onChange={set('staffId')} placeholder="OM-SM-1001" autoCapitalize="characters" autoComplete="username" required className={inputCls} />
            </Field>
            <Field label="Password">
              <input type="password" value={form.password} onChange={set('password')} autoComplete="current-password" required className={inputCls} />
            </Field>
          </>
        )}
        {mode !== 'password' && (
          <Field label="Mobile number" hint={OTP_DEV_MODE ? 'Test mode: no SMS is sent, any registered number works.' : undefined}>
            <input type="tel" inputMode="numeric" value={form.phone} onChange={set('phone')} placeholder="98765 43210" autoComplete="tel-national" required className={inputCls} />
          </Field>
        )}
        {mode === 'reset' && (
          <Field label="New password" hint="At least 8 characters with a letter and a number">
            <input type="password" value={form.newPassword} onChange={set('newPassword')} autoComplete="new-password" required className={inputCls} />
          </Field>
        )}

        <Notice>{error}</Notice>
        <Notice kind="success">{notice}</Notice>

        <PrimaryButton type="submit" disabled={busy} className="w-full">
          {busy ? 'Please wait…' : mode === 'reset' ? 'Reset password' : 'Log in'}
        </PrimaryButton>
      </form>

      <div className="mt-5 flex items-center justify-between text-sm">
        {mode === 'reset' ? (
          <button type="button" onClick={() => switchMode('password')} className="font-semibold text-teal-brand">Back to log in</button>
        ) : (
          <button type="button" onClick={() => switchMode('reset')} className="font-semibold text-teal-brand">Forgot password?</button>
        )}
        <Link to="/rider/register" className="text-ink/60 hover:text-ink">New rider? Register</Link>
      </div>
    </RiderShell>
  )
}
