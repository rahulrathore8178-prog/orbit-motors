import { useEffect, useState } from 'react'
import { Icon, PrimaryButton } from './ui'

const fieldCls =
  'flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3.5 focus-within:border-teal-brand/60'
const inputCls = 'w-full bg-transparent font-medium outline-none placeholder:text-ink/40'

export default function AuthModal({ mode, setMode, onClose, onLogin, onRegister }) {
  const isRegister = mode === 'register'
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      if (isRegister) {
        await onRegister({ name: form.name, email: form.email, phone: form.phone, password: form.password })
      } else {
        await onLogin({ email: form.email, password: form.password })
      }
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  const switchMode = () => {
    setError('')
    setMode(isRegister ? 'login' : 'register')
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex overflow-y-auto overscroll-contain bg-black/70 p-4 backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div role="dialog" aria-modal="true" aria-label={isRegister ? 'Create account' : 'Sign in'} className="glass-strong animate-fade-up m-auto w-full max-w-md rounded-3xl p-6 sm:p-9">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-2xl font-extrabold">{isRegister ? 'Create your account' : 'Welcome back'}</h2>
            <p className="mt-1 text-sm text-ink/60">
              {isRegister ? 'Track and manage your bookings.' : 'Sign in to see your bookings.'}
            </p>
          </div>
          <button onClick={onClose} aria-label="Close" className="-mr-2 -mt-2 rounded-full p-3 text-ink/60 transition hover:bg-white/10">
            <Icon name="X" className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={submit} className="mt-6 space-y-3">
          {isRegister && (
            <label className={fieldCls}>
              <Icon name="User" className="h-5 w-5 text-teal-brand" />
              <input required minLength={2} maxLength={80} autoComplete="name" autoFocus placeholder="Full name" value={form.name} onChange={set('name')} className={inputCls} />
            </label>
          )}
          <label className={fieldCls}>
            <Icon name="Mail" className="h-5 w-5 text-teal-brand" />
            <input required type="email" maxLength={254} autoComplete="email" autoFocus={!isRegister} placeholder="Email" value={form.email} onChange={set('email')} className={inputCls} />
          </label>
          {isRegister && (
            <label className={fieldCls}>
              <Icon name="Phone" className="h-5 w-5 text-teal-brand" />
              <input inputMode="tel" maxLength={14} autoComplete="tel" placeholder="Phone (optional)" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value.replace(/[^\d+]/g, '') }))} className={inputCls} />
            </label>
          )}
          <label className={fieldCls}>
            <Icon name="Lock" className="h-5 w-5 text-teal-brand" />
            <input required type="password" minLength={isRegister ? 8 : 1} maxLength={72} autoComplete={isRegister ? 'new-password' : 'current-password'} placeholder={isRegister ? 'Password (min 8 characters)' : 'Password'} value={form.password} onChange={set('password')} className={inputCls} />
          </label>

          {error && (
            <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
              {error}
            </p>
          )}

          <PrimaryButton type="submit" disabled={busy} className="w-full">
            {busy ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}
          </PrimaryButton>
        </form>

        <p className="mt-5 text-center text-sm text-ink/60">
          {isRegister ? 'Already have an account?' : 'New to Orbit Motors?'}{' '}
          <button onClick={switchMode} className="font-semibold text-teal-brand hover:underline">
            {isRegister ? 'Sign in' : 'Create an account'}
          </button>
        </p>
      </div>
    </div>
  )
}
