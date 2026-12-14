import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon, PrimaryButton } from '../ui'
import { api } from '../../api'
import { useAuth } from '../../auth'
import { useCatalog } from '../../catalog'
import { AuthShell, Field, inputCls, plateKey } from './Fields'
import CarPicker from './CarPicker'
import AddressForm from './AddressForm'
import { GoogleButton, useGoogleStart } from './Login'

const STEPS = ['About you', 'Your car', 'Your address']

const POINTS = [
    { icon: 'Check', title: 'One-time setup', text: 'Your details are saved, so booking later takes a few taps.' },
    { icon: 'Car', title: 'Add more cars anytime', text: 'Keep every car in the family and pick one when you book.' },
    { icon: 'MapPin', title: 'Home, office, anywhere', text: 'Save as many addresses as you like with names you will remember.' },
]

const PLATE_OK = /^[A-Z0-9]{6,11}$/
const PHONE_OK = /^[6-9]\d{9}$/

function Stepper({ step }) {
    return (
        <ol className="mb-8 flex items-center">
            {STEPS.map((label, i) => (
                <li key={label} className="flex flex-1 items-center last:flex-none">
                    <span className="flex items-center gap-2">
                        <span
                            className={`grid h-9 w-9 place-items-center rounded-full text-sm font-bold transition ${i <= step
                                ? 'bg-teal-brand text-black shadow-lg shadow-teal-brand/30'
                                : 'border border-white/15 bg-white/5 text-ink/50'
                                }`}
                        >
                            {i < step ? <Icon name="Check" className="h-4 w-4" strokeWidth={3} /> : i + 1}
                        </span>
                        <span className={`hidden text-sm font-semibold sm:block ${i <= step ? '' : 'text-ink/50'}`}>{label}</span>
                    </span>
                    {i < STEPS.length - 1 && (
                        <span className={`mx-2 h-0.5 sm:mx-3 flex-1 rounded ${i < step ? 'bg-teal-brand' : 'bg-white/10'}`} />
                    )}
                </li>
            ))}
        </ol>
    )
}

export default function Register() {
    const { register } = useAuth()
    const { cities } = useCatalog()
    const navigate = useNavigate()

    const { busy: googleBusy, start: startGoogle } = useGoogleStart()
    const [status, setStatus] = useState('checking') // 'checking' | 'google' | 'none' | 'error'
    const [statusError, setStatusError] = useState('')
    const [statusRetry, setStatusRetry] = useState(0)
    const [googleEmail, setGoogleEmail] = useState('') // the verified Google address from the sign-in
    const [phone, setPhone] = useState('') // 10 digits, no +91
    const [step, setStep] = useState(0)
    const [name, setName] = useState('')
    const [car, setCar] = useState({ brandId: '', modelId: '', label: '', nickname: '', plate: '' })
    const [address, setAddress] = useState({
        label: 'Home', house: '', building: '', street: '', landmark: '', pincode: '', city: cities[0] ?? '', location: null,
    })
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')

    // A new customer arrives here from Google. Without a Google sign-in there is nothing to register.
    useEffect(() => {
        let off = false
        api
            .registrationStatus()
            .then((r) => {
                if (off) return
                if (r.google) {
                    setGoogleEmail(r.google.email)
                    setName((n) => n || r.google.name || '')
                    setStatus('google')
                } else {
                    setStatus('none')
                }
            })
            .catch((e) => {
                if (off) return
                setStatusError(e.message)
                setStatus('error')
            })
        return () => { off = true }
    }, [statusRetry])

    const patchCar = (patch) => setCar((c) => ({ ...c, ...patch }))
    const patchAddress = (patch) => setAddress((a) => ({ ...a, ...patch }))

    const valid = [
        name.trim().length >= 2 && PHONE_OK.test(phone),
        Boolean(car.brandId && car.modelId) && PLATE_OK.test(plateKey(car.plate)),
        Boolean(address.label.trim() && address.house.trim() && address.street.trim().length >= 2 && /^[1-9]\d{5}$/.test(address.pincode) && address.city),
    ]

    const next = () => {
        setError('')
        setStep((s) => s + 1)
    }
    const back = () => {
        setError('')
        setStep((s) => s - 1)
    }

    const finish = async () => {
        if (busy) return
        setBusy(true)
        setError('')
        try {
            await register({
                name: name.trim(),
                phone,
                car: { brandId: car.brandId, modelId: car.modelId, nickname: car.nickname.trim(), plate: plateKey(car.plate) },
                address: {
                    label: address.label.trim(),
                    house: address.house.trim(),
                    building: address.building.trim(),
                    street: address.street.trim(),
                    landmark: address.landmark.trim(),
                    pincode: address.pincode,
                    city: address.city,
                    location: address.location ?? undefined,
                },
            })
            navigate('/home', { replace: true })
        } catch (e) {
            if (e.status === 401) navigate('/login', { replace: true, state: { notice: e.message } })
            else {
                setError(e.message)
                setBusy(false)
            }
        }
    }

    if (status !== 'google') {
        return (
            <AuthShell
                title="Let's set up your garage."
                text="Continue with Google first, then finish creating your account here in three quick steps."
                points={POINTS}
            >
                <div className="glass-strong rounded-3xl p-6 sm:p-8">
                    <h2 className="text-2xl font-extrabold">
                        {status === 'checking' ? 'One moment…' : status === 'error' ? 'Something went wrong' : 'Continue with Google'}
                    </h2>
                    <p className="mt-2 text-sm text-ink/60">
                        {status === 'error'
                            ? statusError
                            : status === 'checking'
                                ? 'Getting things ready.'
                                : 'Sign in with Google to create your account. It only takes a moment.'}
                    </p>
                    {status === 'none' && (
                        <div className="mt-6">
                            <GoogleButton onClick={startGoogle} busy={googleBusy} />
                        </div>
                    )}
                    {status === 'error' && (
                        <button
                            onClick={() => {
                                setStatus('checking')
                                setStatusError('')
                                setStatusRetry((n) => n + 1)
                            }}
                            className="mt-6 font-semibold text-teal-brand hover:underline"
                        >
                            Try again
                        </button>
                    )}
                </div>
            </AuthShell>
        )
    }

    const last = step === STEPS.length - 1

    return (
        <AuthShell
            title="Let's set up your garage."
            text="Three quick steps, once. After this, booking a wash is just pick a package and a time."
            points={POINTS}
        >
            <div className="glass-strong min-w-0 rounded-3xl p-4 sm:p-8">
                <Stepper step={step} />

                <div key={step} className="animate-slide-in">
                    {step === 0 && (
                        <div className="space-y-4">
                            <div>
                                <h2 className="text-2xl font-extrabold">What should we call you?</h2>
                                <p className="mt-1.5 text-sm text-ink/60">Our partner will use this name when they arrive.</p>
                            </div>

                            <Field label="Full name" icon="User">
                                <input
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    maxLength={80}
                                    placeholder="e.g. Rahul Sharma"
                                    autoComplete="name"
                                    autoFocus
                                    className={inputCls}
                                />
                            </Field>

                            <Field label="Google email" icon="Mail" hint="From your Google account. This is how you sign in.">
                                <input value={googleEmail} readOnly className={`${inputCls} text-ink/70`} />
                                <Icon name="ShieldCheck" className="h-5 w-5 shrink-0 text-emerald-400" />
                            </Field>

                            <Field label="Mobile number" icon="Phone" hint="Our rider may call this when they arrive. Used for booking updates only.">
                                <span className="text-[0.95rem] font-semibold text-ink/70">+91</span>
                                <span className="h-5 w-px bg-white/15" />
                                <input
                                    value={phone}
                                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                                    inputMode="numeric"
                                    placeholder="10-digit number"
                                    autoComplete="tel-national"
                                    className={inputCls}
                                />
                            </Field>
                        </div>
                    )}

                    {step === 1 && (
                        <div className="space-y-5">
                            <div>
                                <h2 className="text-2xl font-extrabold">Add your car</h2>
                                <p className="mt-1.5 text-sm text-ink/60">You can add more cars later from your profile.</p>
                            </div>

                            <CarPicker value={car} onChange={patchCar} />

                            {car.modelId && (
                                <div className="space-y-4 border-t border-white/10 pt-5">
                                    <p className="text-sm text-ink/60">
                                        Selected: <b className="text-ink">{car.label}</b>
                                    </p>
                                    <Field label="Car number" icon="Car" hint="Needed so our partner can spot your car. e.g. DL 01 AB 1234">
                                        <input
                                            value={car.plate}
                                            onChange={(e) => patchCar({ plate: e.target.value.toUpperCase().replace(/[^A-Z0-9 -]/g, '').slice(0, 13) })}
                                            placeholder="DL 01 AB 1234"
                                            autoCapitalize="characters"
                                            autoComplete="off"
                                            className={`${inputCls} tracking-wider`}
                                        />
                                    </Field>
                                    <Field label="Nickname (optional)" hint="Handy when you have more than one car.">
                                        <input
                                            value={car.nickname}
                                            onChange={(e) => patchCar({ nickname: e.target.value })}
                                            maxLength={30}
                                            placeholder="e.g. Papa's Creta"
                                            className={inputCls}
                                        />
                                    </Field>
                                </div>
                            )}
                        </div>
                    )}

                    {step === 2 && (
                        <div className="space-y-5">
                            <div>
                                <h2 className="text-2xl font-extrabold">Where should we come?</h2>
                                <p className="mt-1.5 text-sm text-ink/60">Save your usual spot. You can add more addresses later.</p>
                            </div>
                            <AddressForm value={address} onChange={patchAddress} cities={cities} />
                        </div>
                    )}
                </div>

                {error && (
                    <p role="alert" className="mt-5 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                        {error}
                    </p>
                )}

                <div className="mt-8 flex items-center justify-between">
                    <button
                        onClick={back}
                        disabled={step === 0 || busy}
                        className="rounded-full px-5 py-2.5 font-semibold text-ink/70 transition hover:bg-white/10 disabled:invisible"
                    >
                        Back
                    </button>
                    <PrimaryButton disabled={!valid[step] || busy} onClick={last ? finish : next}>
                        {last ? (busy ? 'Creating your account…' : 'Create my account') : 'Continue'}{' '}
                        <Icon name="ArrowRight" className="h-5 w-5" />
                    </PrimaryButton>
                </div>
            </div>
        </AuthShell>
    )
}