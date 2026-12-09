import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Icon, PrimaryButton } from '../ui'
import { api } from '../../api'
import { useAuth } from '../../auth'
import { useCatalog } from '../../catalog'
import { AuthShell, Field, inputCls, plateKey } from './Fields'
import CarPicker from './CarPicker'
import AddressForm from './AddressForm'

const STEPS = ['About you', 'Your car', 'Your address']

const POINTS = [
    { icon: 'Check', title: 'One-time setup', text: 'Your details are saved, so booking later takes a few taps.' },
    { icon: 'Car', title: 'Add more cars anytime', text: 'Keep every car in the family and pick one when you book.' },
    { icon: 'MapPin', title: 'Home, office, anywhere', text: 'Save as many addresses as you like with names you will remember.' },
]

const PLATE_OK = /^[A-Z0-9]{6,11}$/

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
                        <span className={`mx-3 h-0.5 flex-1 rounded ${i < step ? 'bg-teal-brand' : 'bg-white/10'}`} />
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

    const [phone, setPhone] = useState(null) // the number verified on the login page, e.g. +919876543210
    const [verificationStatus, setVerificationStatus] = useState('checking')
    const [verificationError, setVerificationError] = useState('')
    const [statusRetry, setStatusRetry] = useState(0)
    const [googleEmail, setGoogleEmail] = useState('') // set when the customer came from "Continue with Google"
    const [step, setStep] = useState(0)
    const [name, setName] = useState('')
    const [car, setCar] = useState({ brandId: '', modelId: '', label: '', nickname: '', plate: '' })
    const [address, setAddress] = useState({
        label: 'Home', house: '', building: '', street: '', landmark: '', pincode: '', city: cities[0] ?? '', location: null,
    })
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')

    // Registration requires OTP verification, but keep this route usable before verification too.
    useEffect(() => {
        let off = false
        api
            .registrationStatus()
            .then((r) => {
                if (off) return
                if (r.google) {
                    setGoogleEmail(r.google.email)
                    setName((n) => n || r.google.name || '')
                }
                if (r.phone) {
                    setPhone(r.phone)
                    setVerificationStatus('verified')
                } else {
                    setVerificationStatus('unverified')
                }
            })
            .catch((e) => {
                if (off) return
                setVerificationError(e.message)
                setVerificationStatus('error')
            })
        return () => { off = true }
    }, [statusRetry])

    const patchCar = (patch) => setCar((c) => ({ ...c, ...patch }))
    const patchAddress = (patch) => setAddress((a) => ({ ...a, ...patch }))

    const valid = [
        name.trim().length >= 2,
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

    if (verificationStatus !== 'verified') {
        return (
            <AuthShell
                title="Let's set up your garage."
                text="Verify your mobile number first. Once verified, you can finish creating your account here."
                points={POINTS}
            >
                <div className="glass-strong rounded-3xl p-6 sm:p-8">
                    <h2 className="text-2xl font-extrabold">
                        {verificationStatus === 'checking'
                            ? 'Checking phone verification…'
                            : verificationStatus === 'error'
                                ? 'Could not check verification'
                                : 'Verify your phone first'}
                    </h2>
                    <p className="mt-2 text-sm text-ink/60">
                        {verificationStatus === 'unverified'
                            ? googleEmail
                                ? `You are signed in with Google as ${googleEmail}. Verify your mobile number to finish creating your account.`
                                : 'Sign in with your mobile number and one-time code. New accounts will return here automatically.'
                            : verificationStatus === 'error'
                                ? verificationError
                                : 'Please wait a moment.'}
                    </p>
                    {verificationStatus !== 'checking' && (
                        <div className="mt-6 flex flex-wrap items-center gap-4">
                            <Link to="/login" className="font-semibold text-teal-brand hover:underline">
                                Go to phone verification
                            </Link>
                            {verificationStatus === 'error' && (
                                <button
                                    onClick={() => {
                                        setVerificationStatus('checking')
                                        setVerificationError('')
                                        setStatusRetry((retry) => retry + 1)
                                    }}
                                    className="font-semibold text-ink/70 hover:text-teal-brand"
                                >
                                    Try again
                                </button>
                            )}
                        </div>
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
            <div className="glass-strong rounded-3xl p-6 sm:p-8">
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

                            <Field label="Mobile number" icon="Phone" hint="Verified. This is how you sign in.">
                                <input value={`+91 ${phone.slice(3, 8)} ${phone.slice(8)}`} readOnly className={`${inputCls} text-ink/70`} />
                                <Icon name="ShieldCheck" className="h-5 w-5 shrink-0 text-emerald-400" />
                            </Field>

                            <Field label="Email" icon="Mail">
                                <input disabled placeholder="Coming soon" className={`${inputCls} cursor-not-allowed`} />
                                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-ink/70">Soon</span>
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