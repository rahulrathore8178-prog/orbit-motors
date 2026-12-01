import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { PrimaryButton } from '../components/ui'
import { useRider } from './RiderAuth'
import { riderApi } from './riderApi'
import { Field, Notice, inputCls } from './riderUi'
import { RiderShell } from './RiderLogin'

export default function SetPassword() {
  const { serviceman, setServiceman } = useRider()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (!serviceman) return <Navigate to="/rider/login" replace />
  if (serviceman.passwordSet) return <Navigate to="/rider" replace />

  const submit = async (e) => {
    e.preventDefault()
    if (password !== confirm) return setError('Passwords do not match')
    setBusy(true)
    setError('')
    try {
      const { serviceman: updated } = await riderApi.setPassword(password)
      setServiceman(updated)
      navigate('/rider', { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <RiderShell title="Set your password" subtitle="Save your ID below, you will log in with it">
      <div className="mb-5 rounded-2xl border border-teal-brand/30 bg-teal-brand/10 px-4 py-3 text-center">
        <p className="text-xs uppercase tracking-wide text-ink/50">Your serviceman ID</p>
        <p className="mt-1 font-mono text-xl font-extrabold tracking-wider text-teal-brand">{serviceman.staffId}</p>
      </div>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Password" hint="At least 8 characters with a letter and a number">
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required className={inputCls} />
        </Field>
        <Field label="Confirm password">
          <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required className={inputCls} />
        </Field>
        <Notice>{error}</Notice>
        <PrimaryButton type="submit" disabled={busy} className="w-full">{busy ? 'Saving…' : 'Save password'}</PrimaryButton>
      </form>
    </RiderShell>
  )
}
