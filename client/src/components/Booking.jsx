import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon, PrimaryButton, inr } from './ui'
import { api } from '../api'
import { useAuth } from '../auth'
import { priceFor, useCatalog } from '../catalog'
import { dateRange, dayLabel, dayOfMonth, weekday } from '../dates'
import { PaymentCancelled, payForBooking } from '../payments'

const STEPS = ['Car', 'Service', 'Slot', 'Confirm']
const PHONE_RE = /^\+?\d{10,13}$/

const optionCls = (active) =>
  `flex items-center gap-4 rounded-2xl border p-5 text-left transition hover:-translate-y-0.5 ${active
    ? 'border-teal-brand bg-teal-brand/10 shadow-lg shadow-teal-brand/15'
    : 'border-white/10 bg-white/5 hover:border-teal-brand/40 hover:bg-white/10'
  }`

const fieldCls =
  'flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3.5 focus-within:border-teal-brand/60'

export default function Booking({ booking, update, reset, city }) {
  const { cars, services, slots, slotsLoading, slotsError, today, windowDays, onlinePayments, refreshSlots } = useCatalog()
  const { user } = useAuth()
  const { step, carId, serviceId, slotId, date, address, customerName, phone, paymentMethod, done, result } = booking
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [held, setHeld] = useState(null) // booking created but still awaiting payment
  const car = cars.find((c) => c.id === carId)
  const service = services.find((s) => s.id === serviceId)
  const slot = slots.find((s) => s.id === slotId)
  const price = service ? priceFor(service, car) : 0
  const fee = service ? 49 : 0
  const total = price + fee
  const contactValid = customerName.trim().length >= 2 && PHONE_RE.test(phone.trim())

  const canNext =
    (step === 0 && carId) ||
    (step === 1 && serviceId) ||
    (step === 2 && slotId && address.trim().length > 2) ||
    (step === 3 && contactValid)

  const goTo = (s) => {
    setError('')
    update({ step: s })
  }

  const submit = async () => {
    setSubmitting(true)
    setError('')
    try {
      let created = held
      if (!created) {
        created = await api.createBooking({
          carId, serviceId, slotId, date, city,
          address: address.trim(),
          customerName: customerName.trim(),
          phone: phone.trim(),
          paymentMethod,
        })
      }
      if (created.paymentMethod === 'online') {
        setHeld(created)
        created = await payForBooking(created.code)
        setHeld(null)
      }
      update({ done: true, result: created })
      refreshSlots()
    } catch (e) {
      if (e instanceof PaymentCancelled) {
        setError('Payment not completed. Your slot is held for a few minutes — press Pay to try again.')
      } else {
        setError(held && e.status === 409 ? 'Your payment window expired. Please choose a slot again.' : e.message)
        if (e.status === 409) {
          setHeld(null)
          refreshSlots()
          update({ slotId: '', step: 2 })
        }
      }
    } finally {
      setSubmitting(false)
    }
  }

  const locked = submitting || Boolean(held)

  return (
    <section id="booking" className="relative mx-auto mt-32 max-w-[1200px] scroll-mt-24 px-5 lg:px-10">
      <div className="pointer-events-none absolute -left-10 top-10 -z-10 h-72 w-72 rounded-full bg-teal-brand/15 blur-3xl" />
      <div className="pointer-events-none absolute -right-10 bottom-0 -z-10 h-80 w-80 rounded-full bg-teal-brand/10 blur-3xl" />

      <div className="mb-12 text-center">
        <span className="glass inline-block rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-teal-brand">
          Slot booking
        </span>
        <h2 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-5xl">Book your wash</h2>
        <p className="mt-3 text-ink/60">Pick your car, package and slot — we'll handle the rest.</p>
      </div>

      <div className="glass-strong rounded-[2rem] p-6 sm:p-10">
        {done ? (
          <div className="animate-fade-up py-12 text-center">
            <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-teal-brand text-black shadow-xl shadow-teal-brand/40">
              <Icon name="PartyPopper" className="h-10 w-10" />
            </span>
            <h3 className="mt-6 text-3xl font-extrabold">You're booked!</h3>
            <p className="mx-auto mt-3 max-w-md leading-relaxed text-ink/70">
              {result.serviceName} for your {result.carLabel}: {dayLabel(result.date, today)}, {result.slotLabel}, at{' '}
              {result.address}. Total <b className="text-teal-brand">{inr(result.total)}</b>.
            </p>
            <p className="mt-2 text-sm text-ink/50">Booking ID {result.code}</p>
            <p className="mt-1 text-sm text-ink/50">
              {result.paymentStatus === 'paid' ? 'Paid online — thank you!' : 'Pay after the wash.'}
            </p>
            <PrimaryButton className="mt-8" onClick={reset}>
              Book another wash
            </PrimaryButton>
            {user && (
              <p className="mt-4 text-sm">
                <Link to="/my-bookings" className="font-semibold text-teal-brand hover:underline">View my bookings</Link>
              </p>
            )}
          </div>
        ) : (
          <div className="grid gap-10 lg:grid-cols-[1fr_320px]">
            <div>
              {/* Stepper */}
              <ol className="mb-10 flex items-center">
                {STEPS.map((label, i) => (
                  <li key={label} className="flex flex-1 items-center last:flex-none">
                    <button onClick={() => i < step && !locked && goTo(i)} className="flex items-center gap-2">
                      <span
                        className={`grid h-9 w-9 place-items-center rounded-full text-sm font-bold transition ${i <= step
                            ? 'bg-teal-brand text-black shadow-lg shadow-teal-brand/30'
                            : 'border border-white/15 bg-white/5 text-ink/50'
                          }`}
                      >
                        {i < step ? <Icon name="Check" className="h-4 w-4" strokeWidth={3} /> : i + 1}
                      </span>
                      <span className={`hidden text-sm font-semibold sm:block ${i <= step ? '' : 'text-ink/50'}`}>
                        {label}
                      </span>
                    </button>
                    {i < STEPS.length - 1 && (
                      <span className={`mx-3 h-0.5 flex-1 rounded ${i < step ? 'bg-teal-brand' : 'bg-white/10'}`} />
                    )}
                  </li>
                ))}
              </ol>

              <div key={step} className="animate-slide-in min-h-[300px]">
                {step === 0 && (
                  <>
                    <h3 className="mb-5 text-xl font-bold">Which car are we washing?</h3>
                    <div className="grid gap-4 sm:grid-cols-2">
                      {cars.map((c) => (
                        <button key={c.id} onClick={() => update({ carId: c.id })} className={optionCls(carId === c.id)}>
                          <span className="grid h-12 w-12 place-items-center rounded-xl bg-white/10">
                            <Icon name="Car" className="h-6 w-6 text-teal-brand" />
                          </span>
                          <span className="flex-1">
                            <span className="block font-bold">{c.label}</span>
                            <span className="text-sm text-ink/60">{c.type}</span>
                          </span>
                          {carId === c.id && <Icon name="Check" className="h-5 w-5 text-teal-brand" />}
                        </button>
                      ))}
                    </div>
                  </>
                )}

                {step === 1 && (
                  <>
                    <h3 className="mb-5 text-xl font-bold">Pick a wash package</h3>
                    <div className="grid gap-4">
                      {services.map((s) => (
                        <button
                          key={s.id}
                          onClick={() => update({ serviceId: s.id })}
                          className={optionCls(serviceId === s.id)}
                        >
                          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white/10">
                            <Icon name={s.icon} className="h-6 w-6 text-teal-brand" />
                          </span>
                          <span className="flex-1">
                            <span className="flex items-center gap-2 font-bold">
                              {s.name}
                              {s.popular && (
                                <span className="rounded-full bg-teal-brand px-2 py-0.5 text-[10px] font-bold uppercase text-black">
                                  Popular
                                </span>
                              )}
                            </span>
                            <span className="text-sm text-ink/60">{s.includes.join(' · ')}</span>
                          </span>
                          <span className="text-right">
                            <span className="block text-lg font-extrabold text-teal-brand">
                              {inr(priceFor(s, car))}
                            </span>
                            <span className="text-xs text-ink/60">{s.duration} min</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  </>
                )}

                {step === 2 && (
                  <>
                    <h3 className="mb-5 text-xl font-bold">Where and when?</h3>
                    <label className={`mb-6 ${fieldCls}`}>
                      <Icon name="MapPin" className="h-5 w-5 text-teal-brand" />
                      <input
                        value={address}
                        onChange={(e) => update({ address: e.target.value })}
                        placeholder="Society / street, area"
                        maxLength={200}
                        className="w-full bg-transparent font-medium outline-none placeholder:text-ink/40"
                      />
                    </label>
                    <p className="mb-3 text-sm font-semibold text-ink/60">Pick a day</p>
                    <div className="mb-6 flex gap-2 overflow-x-auto pb-1">
                      {dateRange(today, windowDays).map((d) => (
                        <button
                          key={d}
                          onClick={() => update({ date: d })}
                          className={`min-w-[4.25rem] rounded-xl border px-3 py-2.5 text-center transition ${date === d
                              ? 'border-teal-brand bg-teal-brand text-black shadow-lg shadow-teal-brand/30'
                              : 'border-white/10 bg-white/5 hover:-translate-y-0.5 hover:border-teal-brand/40 hover:bg-white/10'
                            }`}
                        >
                          <span className="block text-xs font-semibold opacity-70">{d === today ? 'Today' : weekday(d)}</span>
                          <span className="block text-lg font-extrabold">{dayOfMonth(d)}</span>
                        </button>
                      ))}
                    </div>
                    <p className="mb-3 text-sm font-semibold text-ink/60">Slots for {dayLabel(date, today)}</p>
                    {slotsError && (
                      <p className="mb-3 text-sm text-red-400">Couldn't load slots. Please try another day or refresh.</p>
                    )}
                    <div className={`grid grid-cols-2 gap-3 transition sm:grid-cols-3 md:grid-cols-4 ${slotsLoading ? 'opacity-50' : ''}`}>
                      {slots.map((s) => (
                        <button
                          key={s.id}
                          disabled={s.taken}
                          onClick={() => update({ slotId: s.id })}
                          className={`rounded-xl border px-3 py-3 text-sm font-semibold transition ${s.taken
                              ? 'cursor-not-allowed border-transparent bg-white/5 text-ink/25 line-through'
                              : slotId === s.id
                                ? 'border-teal-brand bg-teal-brand text-black shadow-lg shadow-teal-brand/30'
                                : 'border-white/10 bg-white/5 hover:-translate-y-0.5 hover:border-teal-brand/40 hover:bg-white/10'
                            }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                    {!slotsLoading && slots.length > 0 && slots.every((s) => s.taken) && (
                      <p className="mt-3 text-sm text-ink/60">No slots left on this day — please pick another day.</p>
                    )}
                  </>
                )}

                {step === 3 && (
                  <>
                    <h3 className="mb-5 text-xl font-bold">Review & confirm</h3>
                    <div className="space-y-4 rounded-2xl border border-white/10 bg-white/5 p-6">
                      {[
                        ['Car', `${car.label} (${car.type})`],
                        ['Service', service?.name],
                        ['When', `${dayLabel(date, today)}, ${slot?.label}`],
                        ['Where', `${address}, ${city}`],
                      ].map(([k, v]) => (
                        <div key={k} className="flex justify-between gap-6 text-sm">
                          <span className="text-ink/60">{k}</span>
                          <span className="text-right font-semibold">{v}</span>
                        </div>
                      ))}
                    </div>
                    <div className="mt-5 grid gap-3 sm:grid-cols-2">
                      <label className={fieldCls}>
                        <Icon name="User" className="h-5 w-5 text-teal-brand" />
                        <input
                          value={customerName}
                          onChange={(e) => update({ customerName: e.target.value })}
                          placeholder="Your name"
                          maxLength={80}
                          autoComplete="name"
                          className="w-full bg-transparent font-medium outline-none placeholder:text-ink/40"
                        />
                      </label>
                      <label className={fieldCls}>
                        <Icon name="Phone" className="h-5 w-5 text-teal-brand" />
                        <input
                          value={phone}
                          onChange={(e) => update({ phone: e.target.value.replace(/[^\d+]/g, '') })}
                          placeholder="Phone number"
                          inputMode="tel"
                          maxLength={14}
                          autoComplete="tel"
                          className="w-full bg-transparent font-medium outline-none placeholder:text-ink/40"
                        />
                      </label>
                    </div>
                    {onlinePayments ? (
                      <div className="mt-5 grid gap-3 sm:grid-cols-2">
                        {[
                          ['online', 'CreditCard', 'Pay online now', 'UPI, cards, netbanking'],
                          ['on_service', 'House', 'Pay after the wash', 'Cash or UPI at your door'],
                        ].map(([value, icon, title, hint]) => (
                          <button
                            key={value}
                            type="button"
                            disabled={locked}
                            onClick={() => update({ paymentMethod: value })}
                            className={`${optionCls(paymentMethod === value)} disabled:cursor-not-allowed disabled:opacity-60`}
                          >
                            <Icon name={icon} className="h-6 w-6 shrink-0 text-teal-brand" />
                            <span className="flex-1">
                              <span className="block font-bold">{title}</span>
                              <span className="text-sm text-ink/60">{hint}</span>
                            </span>
                            {paymentMethod === value && <Icon name="Check" className="h-5 w-5 text-teal-brand" />}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-4 text-sm text-ink/60">Payment is collected after the wash.</p>
                    )}
                  </>
                )}
              </div>

              {error && (
                <p role="alert" className="mt-4 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                  {error}
                </p>
              )}

              <div className="mt-8 flex items-center justify-between">
                <button
                  onClick={() => goTo(step - 1)}
                  disabled={step === 0 || locked}
                  className="rounded-full px-5 py-2.5 font-semibold text-ink/70 transition hover:bg-white/10 disabled:invisible"
                >
                  Back
                </button>
                <PrimaryButton
                  disabled={!canNext || submitting}
                  onClick={() => (step === 3 ? submit() : goTo(step + 1))}
                >
                  {step === 3
                    ? submitting
                      ? 'Processing…'
                      : paymentMethod === 'online'
                        ? `Pay ${inr(total)}`
                        : 'Confirm booking'
                    : 'Continue'}{' '}
                  <Icon name="ArrowRight" className="h-5 w-5" />
                </PrimaryButton>
              </div>
            </div>

            {/* Summary */}
            <aside className="glass h-fit rounded-3xl p-6 lg:sticky lg:top-28">
              <h4 className="font-bold">Your wash</h4>
              <div className="mt-5 space-y-3 text-sm">
                <div className="flex justify-between"><span className="text-ink/60">Car</span><span className="font-semibold">{car.label}</span></div>
                <div className="flex justify-between"><span className="text-ink/60">Service</span><span className="font-semibold">{service?.name ?? '—'}</span></div>
                <div className="flex justify-between"><span className="text-ink/60">Time</span><span className="font-semibold">{slot ? `${dayLabel(date, today)}, ${slot.label}` : '—'}</span></div>
                <div className="flex justify-between"><span className="text-ink/60">Duration</span><span className="font-semibold">{service ? `${service.duration} min` : '—'}</span></div>
              </div>
              <div className="my-5 h-px bg-white/10" />
              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between"><span className="text-ink/60">Wash</span><span>{service ? inr(price) : '—'}</span></div>
                <div className="flex justify-between"><span className="text-ink/60">Doorstep fee</span><span>{service ? inr(fee) : '—'}</span></div>
                <div className="flex justify-between pt-1 text-lg font-extrabold"><span>Total</span><span className="text-teal-brand">{service ? inr(total) : '—'}</span></div>
              </div>
            </aside>
          </div>
        )}
      </div>
    </section>
  )
}