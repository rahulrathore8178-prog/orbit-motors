import { useState } from 'react'
import { Icon } from '../ui'
import { Field, inputCls } from './Fields'

const PRESETS = ['Home', 'Office']

/**
 * Controlled address editor. `value` holds label, house, building, street, landmark, pincode, city and an
 * optional location { lat, lng, accuracy }; `onChange(patch)` receives only what changed.
 */
export default function AddressForm({ value, onChange, cities }) {
    const [other, setOther] = useState(() => Boolean(value.label) && !PRESETS.includes(value.label))
    const [locating, setLocating] = useState(false)
    const [locError, setLocError] = useState('')
    const set = (key, fn) => (e) => onChange({ [key]: fn ? fn(e.target.value) : e.target.value })

    const locate = () => {
        if (!navigator.geolocation) {
            setLocError("Your browser can't share location. Please fill in the address instead.")
            return
        }
        setLocating(true)
        setLocError('')
        navigator.geolocation.getCurrentPosition(
            (p) => {
                onChange({
                    location: {
                        lat: Number(p.coords.latitude.toFixed(6)),
                        lng: Number(p.coords.longitude.toFixed(6)),
                        accuracy: Math.round(p.coords.accuracy),
                    },
                })
                setLocating(false)
            },
            (err) => {
                setLocError(
                    err.code === 1
                        ? 'Location is blocked for this site. Allow it in your browser settings, or skip this step.'
                        : "We couldn't get your location. Move to an open spot and try again, or skip this step.",
                )
                setLocating(false)
            },
            { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
        )
    }

    const loc = value.location

    return (
        <div className="space-y-4">
            <div>
                <p className="mb-1.5 px-1 text-sm font-semibold text-ink/70">Save this address as</p>
                <div className="flex flex-wrap gap-2">
                    {[...PRESETS, 'Other'].map((l) => {
                        const active = l === 'Other' ? other : !other && value.label === l
                        return (
                            <button
                                key={l}
                                type="button"
                                onClick={() => {
                                    setOther(l === 'Other')
                                    onChange({ label: l === 'Other' ? '' : l })
                                }}
                                className={`rounded-full border px-5 py-2 text-sm font-semibold transition ${active
                                    ? 'border-teal-brand bg-teal-brand text-black shadow-lg shadow-teal-brand/30'
                                    : 'border-white/10 bg-white/5 hover:border-teal-brand/40 hover:bg-white/10'
                                    }`}
                            >
                                {l}
                            </button>
                        )
                    })}
                </div>
                {other && (
                    <div className="mt-3">
                        <Field label="Name this address">
                            <input value={value.label} onChange={set('label')} maxLength={30} placeholder="e.g. Parents' house" autoFocus className={inputCls} />
                        </Field>
                    </div>
                )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
                <Field label="House / flat no." icon="House">
                    <input value={value.house} onChange={set('house')} maxLength={60} placeholder="e.g. B-204" autoComplete="address-line1" className={inputCls} />
                </Field>
                <Field label="Building / society (optional)">
                    <input value={value.building} onChange={set('building')} maxLength={80} placeholder="e.g. Green Park Apartments" autoComplete="address-line2" className={inputCls} />
                </Field>
            </div>

            <Field label="Street / locality" icon="MapPin">
                <input value={value.street} onChange={set('street')} maxLength={120} placeholder="e.g. Sector 21, Dwarka" autoComplete="address-line3" className={inputCls} />
            </Field>

            <Field label="Landmark (optional)" hint="Helps our partner find you faster.">
                <input value={value.landmark} onChange={set('landmark')} maxLength={80} placeholder="e.g. Near the metro station" className={inputCls} />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Pincode">
                    <input value={value.pincode} onChange={set('pincode', (v) => v.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" placeholder="6-digit pincode" autoComplete="postal-code" className={inputCls} />
                </Field>
                <Field label="City">
                    <select value={value.city} onChange={set('city')} className={`${inputCls} appearance-none`}>
                        {cities.map((c) => (
                            <option key={c} value={c} className="bg-[#121212]">{c}</option>
                        ))}
                    </select>
                </Field>
            </div>

            {/* Exact location */}
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                {loc ? (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <span className="grid h-10 w-10 place-items-center rounded-full bg-teal-brand/15">
                                <Icon name="Check" className="h-5 w-5 text-teal-brand" />
                            </span>
                            <div>
                                <p className="text-sm font-bold">Exact location saved</p>
                                <p className="text-xs text-ink/55">
                                    Accurate to about {loc.accuracy ?? '?'} m ·{' '}
                                    <a
                                        href={`https://www.google.com/maps?q=${loc.lat},${loc.lng}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="font-semibold text-teal-brand hover:underline"
                                    >
                                        Check on Google Maps
                                    </a>
                                </p>
                            </div>
                        </div>
                        <div className="flex gap-1">
                            <button type="button" onClick={locate} disabled={locating} className="rounded-full px-3 py-1.5 text-sm font-semibold text-ink/70 transition hover:bg-white/10 disabled:opacity-50">
                                {locating ? 'Updating…' : 'Update'}
                            </button>
                            <button type="button" onClick={() => onChange({ location: null })} className="rounded-full px-3 py-1.5 text-sm font-semibold text-ink/70 transition hover:bg-white/10">
                                Remove
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="max-w-[16rem] text-sm text-ink/65">
                            Standing at the car? Share your exact spot so our partner can find the gate.
                        </p>
                        <button
                            type="button"
                            onClick={locate}
                            disabled={locating}
                            className="glass inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition hover:border-teal-brand/50 hover:bg-white/10 disabled:opacity-60"
                        >
                            <Icon name="LocateFixed" className={`h-4 w-4 text-teal-brand ${locating ? 'animate-pulse' : ''}`} />
                            {locating ? 'Finding you…' : 'Use my current location'}
                        </button>
                    </div>
                )}
                {locError && <p role="alert" className="mt-3 text-xs font-medium text-red-300">{locError}</p>}
            </div>
        </div>
    )
}