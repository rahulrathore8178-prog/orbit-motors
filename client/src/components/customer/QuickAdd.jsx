import { useState } from 'react'
import { LoaderCircle } from 'lucide-react'
import { useAuth } from '../../auth'
import { useCatalog } from '../../catalog'
import Sheet from '../Sheet'
import { PrimaryButton } from '../ui'
import AddressForm from './AddressForm'
import CarPicker from './CarPicker'
import { Field, inputCls, plateKey } from './Fields'

function AddSheet({ title, label, ready, save, onClose, children }) {
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')

    const submit = async () => {
        setBusy(true)
        setError('')
        try {
            await save()
            onClose()
        } catch (e) {
            setError(e.message)
            setBusy(false)
        }
    }

    return (
        <Sheet title={title} onClose={() => !busy && onClose()} footer={
            <>
                {error && <p role="alert" className="mb-3 text-sm text-red-300">{error}</p>}
                <PrimaryButton className="w-full" disabled={!ready || busy} onClick={submit}>
                    {busy ? <LoaderCircle className="h-5 w-5 animate-spin" /> : label}
                </PrimaryButton>
            </>
        }>
            {children}
        </Sheet>
    )
}

export function AddCarSheet({ onClose }) {
    const { addCar } = useAuth()
    const [car, setCar] = useState({ brandId: '', modelId: '', label: '', nickname: '', plate: '' })
    const patch = (p) => setCar((c) => ({ ...c, ...p }))
    const ready = car.modelId && /^[A-Z0-9]{6,11}$/.test(plateKey(car.plate))

    return (
        <AddSheet title="Add a car" label="Save car" ready={ready} onClose={onClose}
            save={() => addCar({ brandId: car.brandId, modelId: car.modelId, nickname: car.nickname.trim(), plate: plateKey(car.plate) })}>
            <CarPicker value={car} onChange={patch} />
            {car.modelId && (
                <div className="mt-5 space-y-4 border-t border-white/10 pt-5">
                    <p className="text-sm text-ink/60">Selected: <b className="text-ink">{car.label}</b></p>
                    <Field label="Car number" icon="Car" hint="e.g. DL 01 AB 1234">
                        <input value={car.plate} autoCapitalize="characters" autoComplete="off" placeholder="DL 01 AB 1234" className={`${inputCls} min-w-0 tracking-wider`}
                            onChange={(e) => patch({ plate: e.target.value.toUpperCase().replace(/[^A-Z0-9 -]/g, '').slice(0, 13) })} />
                    </Field>
                    <Field label="Nickname (optional)">
                        <input value={car.nickname} maxLength={30} placeholder="e.g. Papa's Creta" className={`${inputCls} min-w-0`} onChange={(e) => patch({ nickname: e.target.value })} />
                    </Field>
                </div>
            )}
        </AddSheet>
    )
}

export function AddAddressSheet({ onClose }) {
    const { addAddress } = useAuth()
    const { cities } = useCatalog()
    const [a, setA] = useState({ label: 'Home', house: '', building: '', street: '', landmark: '', pincode: '', city: cities[0] ?? '', location: null })
    const ready = a.label.trim() && a.house.trim() && a.street.trim().length >= 2 && /^[1-9]\d{5}$/.test(a.pincode) && a.city
    const text = (v) => v.trim()

    return (
        <AddSheet title="Add an address" label="Save address" ready={ready} onClose={onClose}
            save={() => addAddress({
                label: text(a.label), house: text(a.house), building: text(a.building), street: text(a.street),
                landmark: text(a.landmark), pincode: a.pincode, city: a.city, location: a.location ?? undefined,
            })}>
            <AddressForm value={a} onChange={(p) => setA((s) => ({ ...s, ...p }))} cities={cities} />
        </AddSheet>
    )
}