import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon, PrimaryButton, STATUS_STYLE, inr } from './ui'
import { api } from '../api'
import { useAuth } from '../auth'
import { useCatalog } from '../catalog'
import { dayLabel } from '../dates'
import { PaymentCancelled, payForBooking } from '../payments'

const PAYMENT_LABEL = {
  paid: 'Paid',
  refunded: 'Refunded',
  refund_pending: 'Refund processing',
}

function paymentLabel(b) {
  if (PAYMENT_LABEL[b.paymentStatus]) return PAYMENT_LABEL[b.paymentStatus]
  if (b.payBy) return `Awaiting payment · pay by ${new Date(b.payBy).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`
  return b.paymentMethod === 'online' ? 'Unpaid' : 'Pay after the wash'
}

function BookingCard({ b, today, onCancel, onUpdated }) {
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [payError, setPayError] = useState('')
  const cancellable = b.status === 'pending' || b.status === 'confirmed'

  const pay = async () => {
    setBusy(true)
    setPayError('')
    try {
      onUpdated(await payForBooking(b.code))
    } catch (e) {
      if (!(e instanceof PaymentCancelled)) setPayError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const cancel = async () => {
    setBusy(true)
    await onCancel(b.code)
    setBusy(false)
    setConfirming(false)
  }

  return (
    <article className="glass-strong rounded-3xl p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="font-mono text-sm font-bold tracking-wider text-ink/60">{b.code}</span>
        <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${STATUS_STYLE[b.status]}`}>{b.status}</span>
      </div>
      <h3 className="mt-3 text-xl font-bold">{b.serviceName}</h3>
      <p className="text-sm text-ink/60">{b.carLabel}</p>
      <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
        <div className="flex items-center gap-2"><Icon name="Calendar" className="h-4 w-4 text-teal-brand" />{dayLabel(b.date, today)}, {b.slotLabel}</div>
        <div className="flex items-center gap-2"><Icon name="MapPin" className="h-4 w-4 text-teal-brand" />{b.address}, {b.city}</div>
      </dl>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
        <span>
          <span className="text-lg font-extrabold text-teal-brand">{inr(b.total)}</span>
          <span className="ml-3 text-sm text-ink/60">{paymentLabel(b)}</span>
        </span>
        {b.payBy && (
          <PrimaryButton onClick={pay} disabled={busy} className="!px-5 !py-2 text-sm">
            {busy ? 'Opening…' : `Pay ${inr(b.total)}`}
          </PrimaryButton>
        )}
        {cancellable &&
          (confirming ? (
            <span className="flex items-center gap-2 text-sm">
              <span className="text-ink/60">Cancel this booking?</span>
              <button onClick={cancel} disabled={busy} className="rounded-full bg-red-500/20 px-4 py-1.5 font-semibold text-red-300 transition hover:bg-red-500/30 disabled:opacity-50">
                {busy ? 'Cancelling…' : 'Yes, cancel'}
              </button>
              <button onClick={() => setConfirming(false)} disabled={busy} className="rounded-full px-3 py-1.5 font-semibold text-ink/70 hover:bg-white/10">
                Keep
              </button>
            </span>
          ) : (
            <button onClick={() => setConfirming(true)} className="rounded-full px-4 py-1.5 text-sm font-semibold text-ink/70 transition hover:bg-white/10">
              Cancel booking
            </button>
          ))}
      </div>
      {payError && <p role="alert" className="mt-3 text-sm text-red-300">{payError}</p>}
    </article>
  )
}

export default function MyBookings() {
  const { user, ready, openAuth } = useAuth()
  const { today } = useCatalog()
  const [bookings, setBookings] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    setBookings(null)
    setError('')
    if (!user) return
    let ignore = false
    api
      .myBookings()
      .then((list) => !ignore && setBookings(list))
      .catch((e) => !ignore && setError(e.message))
    return () => {
      ignore = true
    }
  }, [user])

  const cancel = async (code) => {
    try {
      replace(await api.cancelBooking(code))
    } catch (e) {
      setError(e.message)
    }
  }

  const replace = (updated) => setBookings((list) => list.map((b) => (b.code === updated.code ? updated : b)))

  return (
    <section className="mx-auto min-h-[70vh] max-w-[900px] px-5 pb-10 pt-32 lg:px-10">
      <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">My bookings</h1>

      {!ready ? null : !user ? (
        <div className="glass-strong mt-8 rounded-3xl p-10 text-center">
          <p className="text-ink/70">Sign in to see your bookings.</p>
          <PrimaryButton className="mt-6" onClick={() => openAuth('login')}>Sign in</PrimaryButton>
        </div>
      ) : (
        <div className="mt-8 space-y-5">
          {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</p>}
          {bookings === null && !error && <p className="text-ink/60">Loading…</p>}
          {bookings?.length === 0 && (
            <div className="glass-strong rounded-3xl p-10 text-center">
              <p className="text-ink/70">You haven't booked a wash yet.</p>
              <Link to="/#booking"><PrimaryButton className="mt-6">Book your first wash</PrimaryButton></Link>
            </div>
          )}
          {bookings?.map((b) => <BookingCard key={b.code} b={b} today={today} onCancel={cancel} onUpdated={replace} />)}
        </div>
      )}
    </section>
  )
}
