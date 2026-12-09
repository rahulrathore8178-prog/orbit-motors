import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon, PrimaryButton, STATUS_STYLE, inr } from './ui'
import { api } from '../api'
import { useAuth } from '../auth'
import { useCatalog } from '../catalog'
import { dayLabel } from '../dates'
import { PaymentCancelled, payForBooking } from '../payments'
import ServiceDetails from './ServiceDetails'
import { STAGE_LABEL, STAGE_STYLE } from '../stages'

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
  console.log('[Customer] rendering booking', b)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [payError, setPayError] = useState('')
  const [open, setOpen] = useState(b.canApprove)
  const [reworking, setReworking] = useState(false)
  const [note, setNote] = useState('')
  const [decisionError, setDecisionError] = useState('')
  const cancellable = (b.status === 'pending' || b.status === 'confirmed') && ['booked', 'assigned'].includes(b.stage)

  // Approve / ask for rework. Approving is what completes the service.
  const decide = async (call) => {
    setBusy(true)
    setDecisionError('')
    try {
      onUpdated(await call())
      setReworking(false)
      setNote('')
    } catch (e) {
      console.error('[Customer] approval action failed', e, e?.message, e?.data)
      setDecisionError(e.message)
    } finally {
      setBusy(false)
    }
  }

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
        <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${STAGE_STYLE[b.stage] ?? STATUS_STYLE[b.status]}`}>{STAGE_LABEL[b.stage] ?? b.status}</span>
      </div>
      <h3 className="mt-3 text-xl font-bold">{b.serviceName}</h3>
      <p className="text-sm text-ink/60">{b.carLabel}</p>
      <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
        <div className="flex items-center gap-2"><Icon name="Calendar" className="h-4 w-4 text-teal-brand" />{dayLabel(b.date, today)}, {b.slotLabel}</div>
        <div className="flex items-center gap-2"><Icon name="MapPin" className="h-4 w-4 text-teal-brand" />{b.address}, {b.city}</div>
      </dl>
      {b.canApprove && (
        <div className="mt-5 rounded-2xl border border-violet-400/30 bg-violet-500/10 p-4">
          <p className="font-bold">Your rider has finished. Please check the photos below.</p>
          <p className="mt-1 text-sm text-ink/70">Approving completes the service. If something needs fixing, ask for a rework.</p>
          {reworking ? (
            <div className="mt-3 space-y-3">
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={300}
                rows={3}
                placeholder="What needs to be fixed?"
                className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm outline-none focus:border-teal-brand/60"
              />
              <div className="flex gap-2">
                <button disabled={busy || note.trim().length < 3} onClick={() => decide(() => api.requestRework(b.code, note.trim()))} className="rounded-full bg-orange-400 px-5 py-2 text-sm font-bold text-black disabled:opacity-40">
                  {busy ? 'Sending…' : 'Send to rider'}
                </button>
                <button disabled={busy} onClick={() => setReworking(false)} className="rounded-full px-4 py-2 text-sm font-semibold text-ink/70 hover:bg-white/10">Back</button>
              </div>
            </div>
          ) : (
            <div className="mt-3 flex flex-wrap gap-2">
              <PrimaryButton disabled={busy} onClick={() => decide(() => api.approveBooking(b.code))} className="!px-5 !py-2 text-sm">
                {busy ? 'Saving…' : 'Approve work'}
              </PrimaryButton>
              <button disabled={busy} onClick={() => setReworking(true)} className="rounded-full border border-white/20 px-5 py-2 text-sm font-semibold hover:bg-white/10">Request rework</button>
            </div>
          )}
          {decisionError && <p role="alert" className="mt-3 text-sm text-red-300">{decisionError}</p>}
        </div>
      )}

      {b.stage !== 'cancelled' && (
        <button onClick={() => setOpen((v) => !v)} className="mt-4 text-sm font-semibold text-teal-brand">
          {open ? 'Hide service details' : 'Track service'}
        </button>
      )}
      {open && <div className="mt-3"><ServiceDetails b={b} audience="customer" /></div>}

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
              <Link to="/home#services"><PrimaryButton className="mt-6">Book your first wash</PrimaryButton></Link>
            </div>
          )}
          {bookings?.map((b) => <BookingCard key={b.code} b={b} today={today} onCancel={cancel} onUpdated={replace} />)}
        </div>
      )}
    </section>
  )
}