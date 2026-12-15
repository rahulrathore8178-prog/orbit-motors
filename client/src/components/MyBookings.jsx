import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon, PrimaryButton, STATUS_STYLE, inr } from './ui'
import { api } from '../api'
import { useAuth } from '../auth'
import { useCatalog } from '../catalog'
import { dayLabel } from '../dates'
import { useDispatch, useSelector } from 'react-redux'
import { openService, selectBookings, selectBookingsError, upsertBooking } from '../redux/slices/bookingsSlice'
import { STAGE_LABEL, STAGE_STYLE } from '../stages'
import { paidLine } from './paymentMode'

const PAYMENT_LABEL = {
  paid: 'Paid',
  refunded: 'Refunded',
  refund_pending: 'Refund processing',
}

function paymentLabel(b) {
  if (b.paymentStatus === 'paid') return paidLine(b)
  if (PAYMENT_LABEL[b.paymentStatus]) return PAYMENT_LABEL[b.paymentStatus]
  if (b.stage === 'awaiting_cash') return 'Cash, waiting for rider'
  if (b.stage === 'awaiting_payment') return 'Payment due'
  return b.stage === 'cancelled' ? 'Not charged' : 'Pay after the wash'
}

const ACTION = {
  awaiting_approval: ['Your service is done, waiting for your approval', 'Check the before and after photos, then approve.', 'Review and approve'],
  awaiting_payment: ['Payment pending', 'Choose online or cash to close this service.', 'Pay now'],
  awaiting_cash: ['Confirming your cash payment', 'Waiting for your rider to confirm.', 'View status'],
}

function BookingCard({ b, today, onCancel }) {
  const dispatch = useDispatch()
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const cancellable = (b.status === 'pending' || b.status === 'confirmed') && ['booked', 'assigned'].includes(b.stage)
  const action = ACTION[b.stage]

  const cancel = async () => {
    setBusy(true)
    await onCancel(b.code)
    setBusy(false)
    setConfirming(false)
  }

  return (
    <article className="glass-strong min-w-0 break-words rounded-3xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="font-mono text-sm font-bold tracking-wider text-ink/60">{b.code}</span>
        <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${STAGE_STYLE[b.stage] ?? STATUS_STYLE[b.status]}`}>{STAGE_LABEL[b.stage] ?? b.status}</span>
      </div>
      <h3 className="mt-3 text-xl font-bold">{b.serviceName}</h3>
      <p className="text-sm text-ink/60">{b.carLabel}</p>
      <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
        <div className="flex min-w-0 items-center gap-2"><Icon name="Calendar" className="h-4 w-4 shrink-0 text-teal-brand" />{dayLabel(b.date, today)}, {b.slotLabel}</div>
        <div className="flex min-w-0 items-center gap-2"><Icon name="MapPin" className="h-4 w-4 shrink-0 text-teal-brand" />{b.address}, {b.city}</div>
      </dl>
      {action && (
        <div className="mt-5 rounded-2xl border border-teal-brand/30 bg-teal-brand/10 p-4">
          <p className="font-bold">{action[0]}</p>
          <p className="mt-1 text-sm text-ink/70">{action[1]}</p>
          <PrimaryButton onClick={() => dispatch(openService(b.code))} className="mt-3 w-full !px-5 !py-3 text-sm sm:w-auto">{action[2]}</PrimaryButton>
        </div>
      )}

      {!action && b.stage !== 'cancelled' && (
        <button onClick={() => dispatch(openService(b.code))} className="mt-3 min-h-11 text-sm font-semibold text-teal-brand">
          {b.stage === 'completed' ? 'View details and photos' : 'Track service'}
        </button>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
        <span>
          <span className="text-lg font-extrabold text-teal-brand">{inr(b.total)}</span>
          <span className="ml-3 text-sm text-ink/60">{paymentLabel(b)}</span>
        </span>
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
    </article>
  )
}

export default function MyBookings() {
  const { user, ready, openAuth } = useAuth()
  const { today } = useCatalog()
  const dispatch = useDispatch()
  const bookings = useSelector(selectBookings)
  const loadError = useSelector(selectBookingsError)
  const [actionError, setActionError] = useState('')
  const error = actionError || loadError

  const cancel = async (code) => {
    setActionError('')
    try {
      dispatch(upsertBooking(await api.cancelBooking(code)))
    } catch (e) {
      setActionError(e.message)
    }
  }

  return (
    <section className="mx-auto min-h-[70vh] max-w-[900px] px-4 pb-10 pt-28 sm:px-5 sm:pt-32 lg:px-10">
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
          {bookings?.map((b) => <BookingCard key={b.code} b={b} today={today} onCancel={cancel} />)}
        </div>
      )}
    </section>
  )
}