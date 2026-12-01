import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { PrimaryButton } from '../components/ui'
import { useRider } from './RiderAuth'
import { riderApi } from './riderApi'
import { OTP_DEV_MODE, idTokenFor } from './otp'
import { Field, Notice, inputCls } from './riderUi'
import { RiderShell } from './RiderLogin'

export default function RiderRegister() {
  const { serviceman, acceptSession } = useRider()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', username: '', phone: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (serviceman) return <Navigate to="/rider" replace />

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const session = await riderApi.register({ name: form.name, username: form.username, idToken: idTokenFor(form.phone) })
      acceptSession(session)
      navigate('/rider/set-password', { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <RiderShell title="Join as a rider" subtitle="Your phone number is verified before your ID is created">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Full name" hint="Customers see this name">
          <input value={form.name} onChange={set('name')} minLength={2} maxLength={80} autoComplete="name" required className={inputCls} />
        </Field>
        <Field label="Username" hint="Letters, numbers, dot and underscore">
          <input value={form.username} onChange={set('username')} minLength={3} maxLength={30} pattern="[A-Za-z0-9._]+" autoComplete="username" required className={inputCls} />
        </Field>
        <Field label="Mobile number" hint={OTP_DEV_MODE ? 'Test mode: no SMS is sent.' : undefined}>
          <input type="tel" inputMode="numeric" value={form.phone} onChange={set('phone')} placeholder="98765 43210" autoComplete="tel-national" required className={inputCls} />
        </Field>
        <Notice>{error}</Notice>
        <PrimaryButton type="submit" disabled={busy} className="w-full">{busy ? 'Creating account…' : 'Create account'}</PrimaryButton>
      </form>
      <p className="mt-5 text-center text-sm text-ink/60">
        Already registered? <Link to="/rider/login" className="font-semibold text-teal-brand">Log in</Link>
      </p>
    </RiderShell>
  )
}
