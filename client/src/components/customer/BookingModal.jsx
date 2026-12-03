import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
    Car, MapPin, Sparkles, Calendar, CreditCard, Check, X, Plus, ChevronLeft, ArrowRight,
    Flame, Wallet, Loader2, LocateFixed, RotateCcw, ShieldCheck, Clock, Tag as TagIcon,
} from 'lucide-react'
import { PrimaryButton, GhostButton } from '../ui'
import { api } from '../../api'
import { useAuth } from '../../auth'
import { priceFor, useCatalog } from '../../catalog'
import { addDays } from '../../dates'

const inr = (n) => '₹' + Math.round(n).toLocaleString('en-IN')
const addressLine = (a) =>
    [a.house, a.building, a.street, a.landmark && `near ${a.landmark}`, a.pincode].filter(Boolean).join(', ')
const fullAddress = (a) => `${addressLine(a)}, ${a.city}`.slice(0, 200)
const dateObj = (iso) => new Date(`${iso}T00:00:00`)
const arr = (x) => (Array.isArray(x) ? x : x?.brands ?? x?.models ?? [])
const idOf = (x) => x.id ?? x.key ?? x.value
const nameOf = (x) => x.name ?? x.label ?? String(idOf(x))

const STEPS = ['Choose your car', 'Where should we come?', 'Choose your wash', 'Pick a day & time', 'Review & pay']

// Used until the doorstep fee comes from the database / config.
const DEFAULT_DOORSTEP_FEE = 49

// Edit this list any time to change what customers see.
const INCLUDED = [
    'High-pressure wash from roof to wheels',
    'Thick pressure foam sprayed into every deep crevice',
    'Gentle hand rubbing for a crystal-clear finish',
    'Pressure water rinse to flush out all foam and dirt',
    'Alloy wheels and tyres scrubbed spotless',
    'Door jambs, bonnet and boot edges cleaned',
    'Glass and mirrors wiped streak-free',
    'Dry microfibre wipe to remove every last bit of dust',
    'Final quality check before we leave',
]

const field =
    'w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 font-medium outline-none transition placeholder:text-ink/40 focus:border-teal-brand/60'

const loadRazorpay = () =>
    new Promise((resolve, reject) => {
        if (window.Razorpay) return resolve()
        const s = document.createElement('script')
        s.src = 'https://checkout.razorpay.com/v1/checkout.js'
        s.onload = resolve
        s.onerror = () => reject(new Error('Could not load the payment window. Check your connection.'))
        document.body.appendChild(s)
    })

const Tag = ({ children, hot }) => (
    <span
        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[0.65rem] font-extrabold uppercase tracking-wider ${hot ? 'bg-teal-brand text-black' : 'bg-white/10 text-ink/70'
            }`}
    >
        {children}
    </span>
)

const Err = ({ msg }) =>
    msg ? (
        <p role="alert" className="mt-3 rounded-xl border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm text-red-300">
            {msg}
        </p>
    ) : null

const Field = ({ label, children }) => (
    <label className="block">
        <span className="mb-1.5 block text-sm font-semibold text-ink/70">{label}</span>
        {children}
    </label>
)

function Pick({ selected, onClick, icon: I, title, sub, tags }) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-pressed={selected}
            className={`flex w-full items-center gap-4 rounded-2xl border p-4 text-left transition active:scale-[0.99] ${selected ? 'border-teal-brand bg-teal-brand/10 shadow-[0_0_0_1px_#facc15]' : 'border-white/10 bg-white/5 hover:border-white/25'
                }`}
        >
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-teal-brand/10">
                <I className="h-5 w-5 text-teal-brand" />
            </span>
            <span className="min-w-0 flex-1">
                <span className="block break-words font-bold">{title}</span>
                {sub && <span className="block break-words text-sm text-ink/55">{sub}</span>}
                {tags && <span className="mt-1.5 flex flex-wrap gap-1.5">{tags}</span>}
            </span>
            <span
                className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border ${selected ? 'border-teal-brand bg-teal-brand text-black' : 'border-white/25'
                    }`}
            >
                {selected && <Check className="h-4 w-4" strokeWidth={3} />}
            </span>
        </button>
    )
}

const AddBtn = ({ onClick, children }) => (
    <button
        type="button"
        onClick={onClick}
        className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-teal-brand/40 font-semibold text-teal-brand transition hover:bg-teal-brand/10 active:scale-[0.99]"
    >
        <Plus className="h-5 w-5" /> {children}
    </button>
)

const Row = ({ icon: I, label, value, onEdit }) => (
    <div className="flex items-center gap-3 py-2">
        <I className="h-4 w-4 shrink-0 text-teal-brand" />
        <div className="min-w-0 flex-1">
            <p className="text-xs text-ink/50">{label}</p>
            <p className="break-words text-sm font-semibold">{value}</p>
        </div>
        {onEdit && (
            <button type="button" onClick={onEdit} className="min-h-11 px-2 text-sm font-semibold text-teal-brand">
                Change
            </button>
        )}
    </div>
)

/* ───── Add vehicle ───── */
function AddCar({ onDone, onCancel }) {
    const { addCar } = useAuth()
    const [brands, setBrands] = useState([])
    const [models, setModels] = useState([])
    const [f, setF] = useState({ brandId: '', modelId: '', nickname: '', plate: '' })
    const [busy, setBusy] = useState(false)
    const [err, setErr] = useState('')

    useEffect(() => {
        api.brands().then((b) => setBrands(arr(b))).catch((e) => setErr(e.message))
    }, [])
    useEffect(() => {
        setModels([])
        if (!f.brandId) return
        let off = false
        api.models(f.brandId).then((m) => !off && setModels(arr(m))).catch((e) => !off && setErr(e.message))
        return () => {
            off = true
        }
    }, [f.brandId])

    const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value, ...(k === 'brandId' ? { modelId: '' } : {}) }))

    const save = async () => {
        const plate = f.plate.toUpperCase().replace(/[^A-Z0-9]/g, '')
        if (!f.brandId || !f.modelId) return setErr('Select the brand and model')
        if (!/^[A-Z0-9]{6,11}$/.test(plate)) return setErr('Enter a valid car number, e.g. DL 01 AB 1234')
        setBusy(true)
        setErr('')
        try {
            onDone(await addCar({ ...f, plate, nickname: f.nickname.trim() }))
        } catch (e) {
            setErr(e.message)
            setBusy(false)
        }
    }

    return (
        <div className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <h3 className="font-bold">Add a vehicle</h3>
            <Field label="Brand">
                <select value={f.brandId} onChange={set('brandId')} className={field}>
                    <option value="">Select brand</option>
                    {brands.map((b) => <option key={idOf(b)} value={idOf(b)}>{nameOf(b)}</option>)}
                </select>
            </Field>
            <Field label="Model">
                <select value={f.modelId} onChange={set('modelId')} disabled={!f.brandId} className={`${field} disabled:opacity-50`}>
                    <option value="">{f.brandId && !models.length ? 'Loading…' : 'Select model'}</option>
                    {models.map((m) => <option key={idOf(m)} value={idOf(m)}>{nameOf(m)}</option>)}
                </select>
            </Field>
            <Field label="Nickname (optional)">
                <input value={f.nickname} onChange={set('nickname')} maxLength={30} placeholder="e.g. Papa's Creta" className={field} />
            </Field>
            <Field label="Car number">
                <input value={f.plate} onChange={set('plate')} maxLength={13} placeholder="DL 01 AB 1234" autoCapitalize="characters" className={`${field} uppercase`} />
            </Field>
            <Err msg={err} />
            <div className="flex gap-3">
                {onCancel && <GhostButton className="flex-1" onClick={onCancel} disabled={busy}>Cancel</GhostButton>}
                <PrimaryButton className="flex-1" onClick={save} disabled={busy}>
                    {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Save vehicle'}
                </PrimaryButton>
            </div>
        </div>
    )
}

/* ───── Add address ───── */
function AddAddress({ onDone, onCancel }) {
    const { addAddress } = useAuth()
    const { cities } = useCatalog()
    const [f, setF] = useState({ label: 'Home', house: '', building: '', street: '', landmark: '', pincode: '', city: cities[0] })
    const [loc, setLoc] = useState(null)
    const [locBusy, setLocBusy] = useState(false)
    const [busy, setBusy] = useState(false)
    const [err, setErr] = useState('')
    const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }))

    const getLoc = () => {
        if (!navigator.geolocation) return setErr('Location is not supported on this device')
        setLocBusy(true)
        setErr('')
        navigator.geolocation.getCurrentPosition(
            (p) => {
                setLoc({ lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6), accuracy: Math.round(p.coords.accuracy) })
                setLocBusy(false)
            },
            () => {
                setErr('Could not get your location. You can skip this.')
                setLocBusy(false)
            },
            { enableHighAccuracy: true, timeout: 10000 },
        )
    }

    const save = async () => {
        if (!f.label.trim()) return setErr('Give this address a name')
        if (!f.house.trim() || !f.street.trim()) return setErr('Enter your house/flat number and street')
        if (!/^[1-9]\d{5}$/.test(f.pincode)) return setErr('Enter a valid 6-digit pincode')
        setBusy(true)
        setErr('')
        try {
            onDone(await addAddress({ ...f, ...(loc ? { location: loc } : {}) }))
        } catch (e) {
            setErr(e.message)
            setBusy(false)
        }
    }

    return (
        <div className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <h3 className="font-bold">Add an address</h3>
            <Field label="Save as">
                <div className="mb-2 flex gap-2">
                    {['Home', 'Office', 'Other'].map((l) => (
                        <button key={l} type="button" onClick={() => setF((s) => ({ ...s, label: l }))}
                            className={`min-h-10 rounded-full px-4 text-sm font-semibold transition ${f.label === l ? 'bg-teal-brand text-black' : 'bg-white/10 text-ink/70'}`}>
                            {l}
                        </button>
                    ))}
                </div>
                <input value={f.label} onChange={set('label')} maxLength={30} className={field} />
            </Field>
            <Field label="House / flat no."><input value={f.house} onChange={set('house')} maxLength={60} className={field} /></Field>
            <Field label="Building / society (optional)"><input value={f.building} onChange={set('building')} maxLength={80} className={field} /></Field>
            <Field label="Street / locality"><input value={f.street} onChange={set('street')} maxLength={120} className={field} /></Field>
            <Field label="Landmark (optional)"><input value={f.landmark} onChange={set('landmark')} maxLength={80} className={field} /></Field>
            <div className="grid grid-cols-2 gap-3">
                <Field label="Pincode">
                    <input value={f.pincode} onChange={set('pincode')} inputMode="numeric" maxLength={6} className={field} />
                </Field>
                <Field label="City">
                    <select value={f.city} onChange={set('city')} className={field}>
                        {cities.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                </Field>
            </div>
            <button type="button" onClick={getLoc} disabled={locBusy}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/15 text-sm font-semibold transition hover:border-teal-brand/50">
                {locBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LocateFixed className="h-4 w-4 text-teal-brand" />}
                {loc ? 'Exact location saved ✓' : 'Use my current location (helps us find you)'}
            </button>
            <Err msg={err} />
            <div className="flex gap-3">
                {onCancel && <GhostButton className="flex-1" onClick={onCancel} disabled={busy}>Cancel</GhostButton>}
                <PrimaryButton className="flex-1" onClick={save} disabled={busy}>
                    {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Save address'}
                </PrimaryButton>
            </div>
        </div>
    )
}

/* ───── Main modal / bottom sheet ───── */
export default function BookingModal({ initial = {}, lastServiceKey, onClose, onBooked }) {
    const { user } = useAuth()
    const { services, today, windowDays, onlinePayments, doorstepFee } = useCatalog()
    const cars = user.cars ?? []
    const addresses = user.addresses ?? []

    const initCar = initial.car ?? cars.find((c) => c.isDefault) ?? cars[0]
    const initAddr =
        initial.address ??
        (initial.addressText && addresses.find((a) => addressLine(a) === initial.addressText)) ??
        addresses.find((a) => a.isDefault) ??
        addresses[0]
    const initSvc = services.find((s) => s.id === initial.serviceId)?.id ?? (services.length === 1 ? services[0].id : '')

    const [step, setStep] = useState(initCar && initAddr && initial.serviceId && initSvc ? 3 : 0)
    const [carId, setCarId] = useState(initCar?.id ?? '')
    const [addrId, setAddrId] = useState(initAddr?.id ?? '')
    const [serviceId, setServiceId] = useState(initSvc)
    const [date, setDate] = useState(addDays(today, 1)) // bookings start from tomorrow
    const [slotId, setSlotId] = useState('')
    const [pay, setPay] = useState(onlinePayments ? 'online' : 'on_service')
    const [adding, setAdding] = useState(null)
    const [sl, setSl] = useState({ list: [], loading: false, error: false })
    const [tick, setTick] = useState(0)
    const [veh, setVeh] = useState({ data: null, loading: false, error: false }) // the chosen car's model: category + price multiplier
    const [vTick, setVTick] = useState(0)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const [booking, setBooking] = useState(null)
    const [done, setDone] = useState(false)
    const [shown, setShown] = useState(false)
    const [drag, setDrag] = useState(0)
    const startY = useRef(null)

    const car = cars.find((c) => c.id === carId)
    const addr = addresses.find((a) => a.id === addrId)
    const svc = services.find((s) => s.id === serviceId)
    const city = addr?.city
    const days = Array.from({ length: Math.max(1, windowDays - 1) }, (_, i) => addDays(today, i + 1))

    // Exact price: same formula as the old booking summary (service price x car multiplier + doorstep fee).
    const fee = doorstepFee ?? DEFAULT_DOORSTEP_FEE
    const multiplier = veh.data?.multiplier
    const priceReady = Number.isFinite(multiplier)
    const priceOf = (s) => (priceReady ? priceFor(s, { multiplier }) : null)
    const price = svc ? priceOf(svc) : null
    const total = price != null ? price + fee : null
    // Once the booking exists, the server's numbers are the truth.
    const shownPrice = booking?.price ?? price
    const shownFee = booking?.fee ?? fee
    const shownTotal = booking?.total ?? total
    const typeLabel = veh.data?.categoryLabel ?? car?.category

    const close = useCallback(() => {
        setShown(false)
        setTimeout(onClose, 260)
    }, [onClose])

    // iOS-safe body scroll lock + enter animation + Esc
    useEffect(() => {
        const y = window.scrollY
        const b = document.body.style
        const prev = { position: b.position, top: b.top, width: b.width }
        b.position = 'fixed'
        b.top = `-${y}px`
        b.width = '100%'
        const raf = requestAnimationFrame(() => setShown(true))
        const onKey = (e) => e.key === 'Escape' && close()
        window.addEventListener('keydown', onKey)
        return () => {
            cancelAnimationFrame(raf)
            window.removeEventListener('keydown', onKey)
            b.position = prev.position
            b.top = prev.top
            b.width = prev.width
            window.scrollTo({ top: y, behavior: 'instant' })
        }
    }, [close])

    // Load the chosen car's model (category label + multiplier) so prices can be exact
    useEffect(() => {
        if (!car) return setVeh({ data: null, loading: false, error: false })
        let off = false
        setVeh({ data: null, loading: true, error: false })
        api
            .models(car.brandId)
            .then((r) => {
                if (off) return
                const m = arr(r).find((x) => idOf(x) === car.modelId)
                setVeh({ data: m ?? null, loading: false, error: !m })
            })
            .catch(() => !off && setVeh({ data: null, loading: false, error: true }))
        return () => {
            off = true
        }
    }, [car?.brandId, car?.modelId, vTick]) // eslint-disable-line react-hooks/exhaustive-deps

    // Load slots for the chosen day + the address city
    useEffect(() => {
        if (step !== 3 || !city) return
        let off = false
        setSl((s) => ({ ...s, loading: true, error: false }))
        api
            .slots(date, city)
            .then((list) => {
                if (off) return
                setSl({ list, loading: false, error: false })
                setSlotId((id) => (list.some((s) => s.id === id && !s.taken) ? id : ''))
            })
            .catch(() => !off && setSl({ list: [], loading: false, error: true }))
        return () => {
            off = true
        }
    }, [step, date, city, tick])

    // Swipe-down to close (phones only, from the header area)
    const onTS = (e) => {
        if (window.innerWidth < 768) startY.current = e.touches[0].clientY
    }
    const onTM = (e) => {
        if (startY.current != null) setDrag(Math.max(0, e.touches[0].clientY - startY.current))
    }
    const onTE = () => {
        if (startY.current == null) return
        startY.current = null
        if (drag > 110 && !busy) close()
        setDrag(0)
    }

    const finish = (b) => {
        setBooking(b)
        setDone(true)
        setBusy(false)
        onBooked?.()
    }

    const payOnline = async (b) => {
        await loadRazorpay()
        const o = await api.createPaymentOrder(b.code)
        await new Promise((resolve) => {
            const rzp = new window.Razorpay({
                key: o.keyId ?? o.key ?? o.key_id,
                amount: o.amount,
                currency: o.currency || 'INR',
                order_id: o.orderId ?? o.order_id ?? o.id,
                name: 'Orbit Motors',
                description: b.serviceName || svc?.name,
                prefill: { name: user.name, contact: user.phone },
                theme: { color: '#facc15' },
                handler: async (r) => {
                    try {
                        await api.verifyPayment({ code: b.code, ...r })
                        finish(b)
                    } catch (e) {
                        setError(e.message)
                    }
                    resolve()
                },
                modal: {
                    ondismiss: () => {
                        setError('Payment was not completed. Your slot is held for a few minutes. Tap “Retry payment” to finish.')
                        resolve()
                    },
                },
            })
            rzp.on('payment.failed', (r) => setError(r?.error?.description || 'Payment failed. Please try again.'))
            rzp.open()
        })
        setBusy(false)
    }

    const submit = async () => {
        setBusy(true)
        setError('')
        try {
            let b = booking
            if (!b) {
                b = await api.createBooking({
                    brandId: car.brandId,
                    modelId: car.modelId,
                    serviceId,
                    slotId,
                    date,
                    city: addr.city,
                    address: fullAddress(addr),
                    customerName: user.name,
                    phone: user.phone,
                    paymentMethod: pay,
                })
                setBooking(b)
                // Never charge an amount the customer did not see: show the updated total and ask again.
                if (pay === 'online' && total != null && b.total != null && b.total !== total) {
                    setError(`The price is now ${inr(b.total)}. Please check the total and tap “Retry payment” to continue.`)
                    setBusy(false)
                    return
                }
            }
            if (pay === 'online') return await payOnline(b)
            finish(b)
        } catch (e) {
            setError(e.message)
            setBusy(false)
        }
    }

    const canNext = [!!car, !!addr, !!svc, !!slotId, shownTotal != null && !!slotId][step]
    const next = () => (step === 4 ? submit() : (setError(''), setStep(step + 1)))
    const slotLabel = sl.list.find((s) => s.id === slotId)?.label
    const dateText = dateObj(date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
    const whenText = date === addDays(today, 1) ? 'Tomorrow' : dateText
    const showCarForm = adding === 'car' || cars.length === 0
    const showAddrForm = adding === 'address' || addresses.length === 0

    return (
        <div className="fixed inset-0 z-[100]" role="dialog" aria-modal="true" aria-label="Book a wash">
            <div
                onClick={() => !busy && close()}
                className={`absolute inset-0 bg-black/70 backdrop-blur-sm transition-opacity duration-300 ${shown ? 'opacity-100' : 'opacity-0'}`}
            />
            <div className="pointer-events-none absolute inset-0 flex items-end justify-center md:items-center md:p-6">
                <div
                    style={drag ? { transform: `translateY(${drag}px)`, transition: 'none' } : undefined}
                    className={`pointer-events-auto flex h-[92dvh] w-full flex-col overflow-hidden rounded-t-[2rem] border border-teal-brand/20 bg-[#0e0e0e] shadow-2xl transition duration-300 ease-out md:h-[min(46rem,90vh)] md:max-w-2xl md:rounded-[2rem] ${shown ? 'translate-y-0 opacity-100 md:scale-100' : 'translate-y-full opacity-100 md:translate-y-4 md:scale-95 md:opacity-0'
                        }`}
                >
                    {/* Header (drag area on phones) */}
                    <div onTouchStart={onTS} onTouchMove={onTM} onTouchEnd={onTE} className="shrink-0 border-b border-white/10 px-5 pb-4 pt-3 md:pt-5">
                        <div className="mx-auto mb-3 h-1.5 w-11 rounded-full bg-white/25 md:hidden" />
                        <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                                <p className="text-xs font-bold uppercase tracking-widest text-teal-brand">
                                    {done ? 'Booked' : `Step ${step + 1} of 5`}
                                </p>
                                <h2 className="truncate text-xl font-extrabold">{done ? 'You are all set' : STEPS[step]}</h2>
                            </div>
                            <button onClick={() => !busy && close()} aria-label="Close"
                                className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/15 transition hover:bg-white/10 active:scale-95">
                                <X className="h-5 w-5" />
                            </button>
                        </div>
                        {!done && (
                            <div className="mt-4 flex gap-1.5">
                                {STEPS.map((_, i) => (
                                    <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${i <= step ? 'bg-teal-brand' : 'bg-white/10'}`} />
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Body */}
                    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">
                        <div key={`${step}-${done}`} className="animate-slide-in space-y-3">
                            {done && (
                                <div className="py-4 text-center">
                                    <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-teal-brand text-black shadow-[0_0_40px_rgba(250,204,21,0.5)]">
                                        <Check className="h-10 w-10" strokeWidth={3} />
                                    </span>
                                    <h3 className="mt-6 text-2xl font-extrabold">Booking confirmed</h3>
                                    <p className="mt-2 text-ink/60">
                                        {booking?.paymentMethod === 'online' ? 'Payment received. ' : 'Pay after the wash. '}
                                        We will come to you {whenText === 'Tomorrow' ? 'tomorrow' : `on ${dateText}`}{slotLabel ? `, ${slotLabel}` : ''}.
                                    </p>
                                    <p className="mx-auto mt-6 w-fit rounded-xl border border-dashed border-teal-brand/50 px-6 py-3 font-mono text-lg font-bold tracking-widest text-teal-brand">
                                        {booking?.code}
                                    </p>
                                    {shownTotal != null && (
                                        <p className="mt-3 text-sm text-ink/60">
                                            {booking?.paymentMethod === 'online' ? 'Paid' : 'To pay'} <b className="text-ink">{inr(shownTotal)}</b>
                                        </p>
                                    )}
                                    <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                                        <Link to="/my-bookings" className="flex-1"><PrimaryButton className="w-full">View my bookings</PrimaryButton></Link>
                                        <GhostButton className="flex-1" onClick={close}>Done</GhostButton>
                                    </div>
                                </div>
                            )}

                            {!done && step === 0 && (
                                <>
                                    {!showCarForm && cars.map((c) => (
                                        <Pick key={c.id} selected={carId === c.id} onClick={() => setCarId(c.id)} icon={Car}
                                            title={c.nickname || c.label}
                                            sub={[c.nickname && c.label, c.plate].filter(Boolean).join(' · ')}
                                            tags={c.isDefault && <Tag>Default</Tag>} />
                                    ))}
                                    {showCarForm ? (
                                        <AddCar onCancel={cars.length ? () => setAdding(null) : null}
                                            onDone={(c) => { setCarId(c.id); setAdding(null) }} />
                                    ) : (
                                        <AddBtn onClick={() => setAdding('car')}>Add another vehicle</AddBtn>
                                    )}
                                </>
                            )}

                            {!done && step === 1 && (
                                <>
                                    {!showAddrForm && addresses.map((a) => (
                                        <Pick key={a.id} selected={addrId === a.id} onClick={() => setAddrId(a.id)} icon={MapPin}
                                            title={a.label} sub={`${addressLine(a)}, ${a.city}`}
                                            tags={a.isDefault && <Tag>Default</Tag>} />
                                    ))}
                                    {showAddrForm ? (
                                        <AddAddress onCancel={addresses.length ? () => setAdding(null) : null}
                                            onDone={(a) => { setAddrId(a.id); setAdding(null) }} />
                                    ) : (
                                        <AddBtn onClick={() => setAdding('address')}>Add another address</AddBtn>
                                    )}
                                </>
                            )}

                            {!done && step === 2 && (
                                <>
                                    {priceReady && (
                                        <p className="text-sm text-ink/60">
                                            Prices are for your {car?.nickname || car?.label}. A doorstep fee of {inr(fee)} is added at the end.
                                        </p>
                                    )}
                                    {services.map((s, i) => {
                                        const p = priceOf(s)
                                        return (
                                            <Pick key={s.id} selected={serviceId === s.id} onClick={() => setServiceId(s.id)} icon={Sparkles}
                                                title={s.name}
                                                sub={`${s.duration ? `${s.duration} min · ` : ''}${p != null ? inr(p) : `from ${inr(s.price)}`}`}
                                                tags={<>
                                                    {(s.trending ?? i === 0) && <Tag hot><Flame className="h-3 w-3" /> Trending</Tag>}
                                                    {s.id === lastServiceKey && <Tag><RotateCcw className="h-3 w-3" /> Last booked</Tag>}
                                                </>} />
                                        )
                                    })}
                                </>
                            )}

                            {!done && step === 3 && (
                                <>
                                    <p className="text-sm text-ink/60">Bookings open from tomorrow. Pick a day and a time.</p>
                                    <div className="no-scrollbar -mx-5 flex gap-2.5 overflow-x-auto px-5 pb-2">
                                        {days.map((d, i) => {
                                            const o = dateObj(d)
                                            const on = d === date
                                            return (
                                                <button key={d} type="button" onClick={() => { setDate(d); setSlotId('') }}
                                                    className={`flex w-[4.5rem] shrink-0 flex-col items-center rounded-2xl border py-3 transition active:scale-95 ${on ? 'border-teal-brand bg-teal-brand text-black' : 'border-white/10 bg-white/5'}`}>
                                                    <span className="text-xs font-semibold opacity-70">{i === 0 ? 'Tmrw' : o.toLocaleDateString('en-IN', { weekday: 'short' })}</span>
                                                    <span className="text-xl font-extrabold">{o.getDate()}</span>
                                                    <span className="text-xs font-semibold opacity-70">{o.toLocaleDateString('en-IN', { month: 'short' })}</span>
                                                </button>
                                            )
                                        })}
                                    </div>
                                    <h3 className="pt-3 text-sm font-bold uppercase tracking-widest text-ink/60">Time slots · {city}</h3>
                                    {sl.loading ? (
                                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                                            {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-12 animate-pulse rounded-xl bg-white/5" />)}
                                        </div>
                                    ) : sl.error ? (
                                        <div className="rounded-2xl bg-white/5 p-5 text-center">
                                            <p className="text-ink/65">Could not load slots.</p>
                                            <GhostButton className="mt-3" onClick={() => setTick((t) => t + 1)}>Try again</GhostButton>
                                        </div>
                                    ) : sl.list.every((s) => s.taken) ? (
                                        <p className="rounded-2xl bg-white/5 p-5 text-center text-ink/65">This day is fully booked. Try another day.</p>
                                    ) : (
                                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                                            {sl.list.map((s) => (
                                                <button key={s.id} type="button" disabled={s.taken} onClick={() => setSlotId(s.id)}
                                                    className={`min-h-12 rounded-xl border px-2 text-sm font-semibold transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-30 disabled:line-through ${slotId === s.id ? 'border-teal-brand bg-teal-brand text-black' : 'border-white/10 bg-white/5 hover:border-white/25'
                                                        }`}>
                                                    {s.label}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </>
                            )}

                            {!done && step === 4 && (
                                <>
                                    <div className="divide-y divide-white/10 rounded-2xl border border-white/10 bg-white/[0.03] px-4">
                                        <Row icon={Car} label="Car" value={`${car?.label} · ${car?.plate}`} onEdit={!booking && (() => setStep(0))} />
                                        <Row icon={TagIcon} label="Type" value={<span className="capitalize">{typeLabel ?? '—'}</span>} />
                                        <Row icon={MapPin} label="Address" value={addr && `${addr.label} · ${addressLine(addr)}`} onEdit={!booking && (() => setStep(1))} />
                                        <Row icon={Sparkles} label="Service" value={svc?.name} onEdit={!booking && (() => setStep(2))} />
                                        <Row icon={Calendar} label="Time" value={`${whenText}, ${slotLabel}`} onEdit={!booking && (() => setStep(3))} />
                                        <Row icon={Clock} label="Duration" value={svc?.duration ? `${svc.duration} min` : '—'} />
                                    </div>

                                    {/* Exact price */}
                                    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:p-5">
                                        {veh.loading ? (
                                            <div className="space-y-3">
                                                <div className="h-4 w-full animate-pulse rounded bg-white/10" />
                                                <div className="h-4 w-full animate-pulse rounded bg-white/10" />
                                                <div className="h-6 w-2/3 animate-pulse rounded bg-white/10" />
                                            </div>
                                        ) : shownTotal == null ? (
                                            <div className="text-center">
                                                <p className="text-sm text-ink/65">We could not work out the price for your car.</p>
                                                <GhostButton className="mt-3" onClick={() => setVTick((t) => t + 1)}>Try again</GhostButton>
                                            </div>
                                        ) : (
                                            <>
                                                <div className="space-y-2.5 text-sm">
                                                    <div className="flex justify-between gap-4"><span className="text-ink/60">Wash</span><span className="font-semibold">{inr(shownPrice)}</span></div>
                                                    <div className="flex justify-between gap-4"><span className="text-ink/60">Doorstep fee</span><span className="font-semibold">{inr(shownFee)}</span></div>
                                                </div>
                                                <div className="my-4 h-px bg-white/10" />
                                                <div className="flex items-baseline justify-between gap-4 text-xl font-extrabold">
                                                    <span>Total</span>
                                                    <span className="text-teal-brand">{inr(shownTotal)}</span>
                                                </div>
                                            </>
                                        )}
                                    </div>

                                    <div className="rounded-2xl border border-teal-brand/30 bg-teal-brand/[0.06] p-4 sm:p-5">
                                        <div className="flex items-center gap-2">
                                            <ShieldCheck className="h-5 w-5 text-teal-brand" />
                                            <h3 className="font-extrabold">{INCLUDED.length}-step {svc?.name} · all included</h3>
                                        </div>
                                        <ul className="mt-4 space-y-2.5">
                                            {INCLUDED.map((t, i) => (
                                                <li key={t} style={{ animationDelay: `${i * 60}ms` }} className="animate-fade-up flex items-start gap-3 text-sm font-medium text-ink/85">
                                                    <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-teal-brand text-black">
                                                        <Check className="h-3 w-3" strokeWidth={3.5} />
                                                    </span>
                                                    {t}
                                                </li>
                                            ))}
                                        </ul>
                                    </div>

                                    <h3 className="pt-2 text-sm font-bold uppercase tracking-widest text-ink/60">Payment</h3>
                                    {onlinePayments && (
                                        <Pick selected={pay === 'online'} onClick={() => !booking && setPay('online')} icon={CreditCard}
                                            title="Pay online" sub="UPI, cards, netbanking · secured by Razorpay" />
                                    )}
                                    <Pick selected={pay === 'on_service'} onClick={() => !booking && setPay('on_service')} icon={Wallet}
                                        title="Pay after service"
                                        sub={shownTotal != null ? `Pay ${inr(shownTotal)} in cash or UPI once the wash is done` : 'Cash or UPI once the wash is done'} />
                                </>
                            )}
                            <Err msg={error} />
                        </div>
                    </div>

                    {/* Footer */}
                    {!done && !(step === 0 && showCarForm) && !(step === 1 && showAddrForm) && (
                        <div className="flex shrink-0 gap-3 border-t border-white/10 bg-[#0e0e0e] px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
                            {step > 0 && !booking && (
                                <button onClick={() => { setError(''); setStep(step - 1) }} disabled={busy} aria-label="Back"
                                    className="grid shrink-0 place-items-center rounded-full border border-white/15 transition hover:bg-white/10 active:scale-95"
                                    style={{ height: '3.25rem', width: '3.25rem' }}>
                                    <ChevronLeft className="h-5 w-5" />
                                </button>
                            )}
                            <PrimaryButton className="min-h-[3.25rem] flex-1" onClick={next} disabled={!canNext || busy}>
                                {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : step < 4 ? (<>Continue <ArrowRight className="h-5 w-5" /></>)
                                    : booking ? 'Retry payment'
                                        : pay === 'online' ? (shownTotal != null ? `Pay ${inr(shownTotal)} & confirm` : 'Pay & confirm')
                                            : shownTotal != null ? `Confirm booking · ${inr(shownTotal)}` : 'Confirm booking'}
                            </PrimaryButton>
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}