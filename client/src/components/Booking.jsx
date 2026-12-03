import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon, PrimaryButton, inr } from './ui'
import { api } from '../api'
import { useAuth } from '../auth'
import { priceFor, useCatalog } from '../catalog'
import { dateRange, dayLabel, dayOfMonth, weekday } from '../dates'
import { PaymentCancelled, payForBooking } from '../payments'

const STEPS = ['Brand', 'Car', 'Service', 'Slot', 'Confirm']
const PHONE_RE = /^\+?\d{10,13}$/
const ONLINE_READY = false // flip to true once Razorpay is connected

const CATALOG_BASE = '/api'
const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000'
const getVehicles = async (path) => {
  const res = await fetch(`${API_BASE}${CATALOG_BASE}/vehicles${path}`)
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.message || 'Could not load cars. Please try again.')
  console.log(`GET ${CATALOG_BASE}/vehicles${path} =>`, res.status, data)
  return data
}

const monogram = (name) => {
  const w = name.split(' ')
  return (w.length > 1 ? w[0][0] + w[1][0] : name.slice(0, 2)).toUpperCase()
}

const optionCls = (active) =>
  `flex items-center gap-4 rounded-2xl border p-5 text-left transition hover:-translate-y-0.5 ${active
    ? 'border-teal-brand bg-teal-brand/10 shadow-lg shadow-teal-brand/15'
    : 'border-white/10 bg-white/5 hover:border-teal-brand/40 hover:bg-white/10'
  }`

const tileCls = (active) =>
  `flex flex-col items-center gap-3 rounded-2xl border p-5 text-center transition hover:-translate-y-0.5 ${active
    ? 'border-teal-brand bg-teal-brand/10 shadow-lg shadow-teal-brand/15'
    : 'border-white/10 bg-white/5 hover:border-teal-brand/40 hover:bg-white/10'
  }`

const pillCls = (active) =>
  `shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition ${active
    ? 'border-teal-brand bg-teal-brand text-black shadow-lg shadow-teal-brand/30'
    : 'border-white/10 bg-white/5 hover:border-teal-brand/40 hover:bg-white/10'
  }`

const fieldCls =
  'flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3.5 focus-within:border-teal-brand/60'

const Skeleton = ({ n = 6, cls = 'h-24' }) => (
  <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
    {Array.from({ length: n }).map((_, i) => (
      <div key={i} className={`${cls} animate-pulse rounded-2xl border border-white/10 bg-white/5`} />
    ))}
  </div>
)

const LoadError = ({ message, onRetry }) => (
  <div role="alert" className="rounded-2xl border border-red-400/30 bg-red-500/10 p-5 text-sm text-red-300">
    {message}{' '}
    <button onClick={onRetry} className="font-semibold text-teal-brand hover:underline">Try again</button>
  </div>
)

export default function Booking({ booking, update, reset, city }) {
  const { services, slots, slotsLoading, slotsError, today, windowDays, refreshSlots } = useCatalog()
  const { user } = useAuth()
  const { step, brandId, modelId, serviceId, slotId, date, address, customerName, phone, paymentMethod, done, result } = booking
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [held, setHeld] = useState(null) // booking created but still awaiting payment

  // vehicle catalog (served by backend)
  const [brands, setBrands] = useState([])
  const [brandsLoading, setBrandsLoading] = useState(true)
  const [brandsError, setBrandsError] = useState('')
  const [models, setModels] = useState([])
  const [categories, setCategories] = useState([])
  const [modelsLoading, setModelsLoading] = useState(false)
  const [modelsError, setModelsError] = useState('')
  const [query, setQuery] = useState('')
  const [cat, setCat] = useState('all')
  const [modelsTick, setModelsTick] = useState(0)

  const loadBrands = useCallback(() => {
    setBrandsLoading(true)
    setBrandsError('')
    getVehicles('/brands')
      .then((d) => setBrands(d.brands))
      .catch((e) => setBrandsError(e.message))
      .finally(() => setBrandsLoading(false))
  }, [])

  useEffect(() => { loadBrands() }, [loadBrands])

  useEffect(() => {
    if (!brandId) { setModels([]); return }
    let off = false
    setModels([])
    setModelsLoading(true)
    setModelsError('')
    getVehicles(`/brands/${brandId}/models`)
      .then((d) => {
        if (!off) {
          setModels(d.models ?? [])
          setCategories(d.categories ?? [])
        }
      })
      .catch((e) => { if (!off) setModelsError(e.message) })
      .finally(() => { if (!off) setModelsLoading(false) })
    return () => { off = true }
  }, [brandId, modelsTick])

  // online payments are not live yet: default to pay-after-wash
  useEffect(() => {
    if (!ONLINE_READY && paymentMethod === 'online') update({ paymentMethod: 'on_service' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const brand = brands.find((b) => b.id === brandId)
  const vehicle = models.find((m) => m.id === modelId)
  // bridge so existing priceFor(service, car) keeps working: price is driven by body category
  const carForPrice = vehicle
    ? { id: vehicle.category, key: vehicle.category, label: vehicle.label, type: vehicle.categoryLabel, multiplier: vehicle.multiplier }
    : null
  const priceOf = (s) => (carForPrice ? priceFor(s, carForPrice) : 0)
  const service = services.find((s) => s.id === serviceId)
  const slot = slots.find((s) => s.id === slotId)
  const price = service ? priceOf(service) : 0
  const fee = service ? 49 : 0
  const total = price + fee
  const contactValid = customerName.trim().length >= 2 && PHONE_RE.test(phone.trim())

  const q = query.trim().toLowerCase()
  const filtered = models.filter((m) => (cat === 'all' || m.category === cat) && m.name.toLowerCase().includes(q))
  const groups = categories
    .map((c) => ({ ...c, items: filtered.filter((m) => m.category === c.id) }))
    .filter((g) => g.items.length)

  const canNext =
    (step === 0 && brandId) ||
    (step === 1 && modelId && vehicle) ||
    (step === 2 && serviceId) ||
    (step === 3 && slotId && address.trim().length > 2) ||
    (step === 4 && contactValid && vehicle && service && slot)

  const goTo = (s) => {
    setError('')
    update({ step: s })
  }

  const pickBrand = (id) => {
    if (id !== brandId) {
      update({ brandId: id, modelId: '' })
      setModels([])
      setCategories([])
      setQuery('')
      setCat('all')
    }
  }

  const submit = async () => {
    if (paymentMethod === 'online' && !ONLINE_READY) {
      setError('Online payment is coming soon. Please choose "Pay after the wash" to confirm your booking.')
      return
    }
    setSubmitting(true)
    setError('')
    try {
      let created = held
      if (!created) {
        created = await api.createBooking({
          brandId,
          modelId,
          serviceId, slotId, date, city,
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
          update({ slotId: '', step: 3 })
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
                      <span className={`hidden text-sm font-semibold md:block ${i <= step ? '' : 'text-ink/50'}`}>
                        {label}
                      </span>
                    </button>
                    {i < STEPS.length - 1 && (
                      <span className={`mx-2 h-0.5 flex-1 rounded sm:mx-3 ${i < step ? 'bg-teal-brand' : 'bg-white/10'}`} />
                    )}
                  </li>
                ))}
              </ol>

              <div key={step} className="animate-slide-in min-h-[300px]">
                {/* STEP 0 — Brand */}
                {step === 0 && (
                  <>
                    <h3 className="mb-5 text-xl font-bold">Which company is your car?</h3>
                    {brandsLoading ? (
                      <Skeleton n={6} cls="h-32" />
                    ) : brandsError ? (
                      <LoadError message={brandsError} onRetry={loadBrands} />
                    ) : (
                      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                        {brands.map((b) => (
                          <button key={b.id} onClick={() => pickBrand(b.id)} className={tileCls(brandId === b.id)}>
                            <span className={`grid h-14 w-14 place-items-center rounded-2xl text-lg font-extrabold transition ${brandId === b.id ? 'bg-teal-brand text-black shadow-lg shadow-teal-brand/30' : 'bg-white/10 text-teal-brand'}`}>
                              {monogram(b.name)}
                            </span>
                            <span>
                              <span className="block font-bold">{b.name}</span>
                              <span className="text-xs text-ink/60">{b.modelCount} models</span>
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}

                {/* STEP 1 — Car model */}
                {step === 1 && (
                  <>
                    <h3 className="mb-5 text-xl font-bold">Which {brand?.name ?? ''} car?</h3>
                    <label className={`mb-4 ${fieldCls}`}>
                      <Icon name="Car" className="h-5 w-5 text-teal-brand" />
                      <input
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search your car"
                        maxLength={40}
                        className="w-full bg-transparent font-medium outline-none placeholder:text-ink/40"
                      />
                    </label>
                    <div className="mb-6 flex gap-2 overflow-x-auto pb-1">
                      <button onClick={() => setCat('all')} className={pillCls(cat === 'all')}>All</button>
                      {categories.map((c) => (
                        <button key={c.id} onClick={() => setCat(c.id)} className={pillCls(cat === c.id)}>
                          {c.label}
                        </button>
                      ))}
                    </div>
                    {modelsLoading ? (
                      <Skeleton n={6} cls="h-24" />
                    ) : modelsError ? (
                      <LoadError message={modelsError} onRetry={() => setModelsTick((t) => t + 1)} />
                    ) : groups.length === 0 ? (
                      <p className="text-sm text-ink/60">No cars match your search.</p>
                    ) : (
                      <div className="space-y-7">
                        {groups.map((g) => (
                          <div key={g.id}>
                            <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-ink/50">{g.label}</p>
                            <div className="grid gap-4 sm:grid-cols-2">
                              {g.items.map((m) => (
                                <button key={m.id} onClick={() => update({ modelId: m.id })} className={optionCls(modelId === m.id)}>
                                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white/10">
                                    <Icon name="Car" className="h-6 w-6 text-teal-brand" />
                                  </span>
                                  <span className="flex-1">
                                    <span className="block font-bold">{m.name}</span>
                                    <span className="text-sm text-ink/60">{m.categoryLabel}</span>
                                  </span>
                                  {modelId === m.id && <Icon name="Check" className="h-5 w-5 text-teal-brand" />}
                                </button>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}

                {/* STEP 2 — Service */}
                {step === 2 && (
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
                              {carForPrice ? inr(priceOf(s)) : '—'}
                            </span>
                            <span className="text-xs text-ink/60">{s.duration} min</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  </>
                )}

                {/* STEP 3 — Where and when */}
                {step === 3 && (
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

                {/* STEP 4 — Confirm */}
                {step === 4 && (
                  <>
                    <h3 className="mb-5 text-xl font-bold">Review & confirm</h3>
                    <div className="space-y-4 rounded-2xl border border-white/10 bg-white/5 p-6">
                      {[
                        ['Car', vehicle ? `${vehicle.label} (${vehicle.categoryLabel})` : '—'],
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
                    <div className="mt-5 grid gap-3 sm:grid-cols-2">
                      {[
                        ['online', 'CreditCard', 'Pay online now', 'UPI, cards, netbanking'],
                        ['on_service', 'House', 'Pay after the wash', 'Cash or UPI at your door'],
                      ].map(([value, icon, title, hint]) => (
                        <button
                          key={value}
                          type="button"
                          disabled={locked}
                          onClick={() => { setError(''); update({ paymentMethod: value }) }}
                          className={`${optionCls(paymentMethod === value)} disabled:cursor-not-allowed disabled:opacity-60`}
                        >
                          <Icon name={icon} className="h-6 w-6 shrink-0 text-teal-brand" />
                          <span className="flex-1">
                            <span className="flex items-center gap-2 font-bold">
                              {title}
                              {value === 'online' && !ONLINE_READY && (
                                <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase text-ink/70">
                                  Soon
                                </span>
                              )}
                            </span>
                            <span className="text-sm text-ink/60">{hint}</span>
                          </span>
                          {paymentMethod === value && <Icon name="Check" className="h-5 w-5 text-teal-brand" />}
                        </button>
                      ))}
                    </div>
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
                  onClick={() => (step === 4 ? submit() : goTo(step + 1))}
                >
                  {step === 4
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
                <div className="flex justify-between gap-4"><span className="text-ink/60">Car</span><span className="text-right font-semibold">{vehicle?.label ?? brand?.name ?? '—'}</span></div>
                <div className="flex justify-between"><span className="text-ink/60">Type</span><span className="font-semibold">{vehicle?.categoryLabel ?? '—'}</span></div>
                <div className="flex justify-between"><span className="text-ink/60">Service</span><span className="font-semibold">{service?.name ?? '—'}</span></div>
                <div className="flex justify-between"><span className="text-ink/60">Time</span><span className="font-semibold">{slot ? `${dayLabel(date, today)}, ${slot.label}` : '—'}</span></div>
                <div className="flex justify-between"><span className="text-ink/60">Duration</span><span className="font-semibold">{service ? `${service.duration} min` : '—'}</span></div>
              </div>
              <div className="my-5 h-px bg-white/10" />
              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between"><span className="text-ink/60">Wash</span><span>{service && carForPrice ? inr(price) : '—'}</span></div>
                <div className="flex justify-between"><span className="text-ink/60">Doorstep fee</span><span>{service ? inr(fee) : '—'}</span></div>
                <div className="flex justify-between pt-1 text-lg font-extrabold"><span>Total</span><span className="text-teal-brand">{service && carForPrice ? inr(total) : '—'}</span></div>
              </div>
            </aside>
          </div>
        )}
      </div>
    </section>
  )
} 