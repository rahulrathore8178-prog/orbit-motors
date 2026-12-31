import { useState } from 'react'
import { Check, LoaderCircle, Tag, Wallet } from 'lucide-react'
import { api } from '../../api'
import { inr } from '../ui'

export function WalletToggle({ available, applied, checked, onChange, disabled }) {
    return (
        <label data-rise className="panel-in flex cursor-pointer items-center gap-4 rounded-2xl border border-white/10 bg-white/5 p-4 transition-colors hover:border-teal-brand/40">
            <Wallet className="h-6 w-6 shrink-0 text-teal-brand" />
            <span className="min-w-0 flex-1">
                <span className="block font-bold">Use Orbit wallet</span>
                <span className="block text-sm text-ink/60">{checked ? `${inr(applied)} of ${inr(available)} will be used` : `${inr(available)} available`}</span>
            </span>
            <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="h-5 w-5 accent-teal-brand" />
        </label>
    )
}

export function PromoBox({ booking: b, onUpdate }) {
    const [value, setValue] = useState('')
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')

    const run = async (call) => {
        setBusy(true)
        setError('')
        try {
            onUpdate(await call())
            setValue('')
        } catch (e) {
            setError(e.message)
        } finally {
            setBusy(false)
        }
    }
    const apply = (e) => {
        e.preventDefault()
        if (value.trim()) run(() => api.applyPromo(b.code, value.trim()))
    }

    return (
        <div data-rise className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="flex items-center gap-2 text-sm font-bold"><Tag className="h-4 w-4 text-teal-brand" /> Have a promo code?</p>
            {b.promoCode ? (
                <div className="mt-3 flex items-center justify-between gap-3">
                    <p className="flex items-center gap-2 text-sm font-semibold text-emerald-300"><Check className="h-4 w-4" /> {b.promoCode} applied</p>
                    <button type="button" disabled={busy} onClick={() => run(() => api.removePromo(b.code))} className="min-h-11 text-sm font-semibold text-ink/60">Remove</button>
                </div>
            ) : (
                <form onSubmit={apply} className="mt-3 flex gap-2">
                    <input value={value} onChange={(e) => setValue(e.target.value.toUpperCase())} maxLength={20} placeholder="ORBXXXXXX" aria-label="Promo code" autoCapitalize="characters"
                        className="min-w-0 flex-1 rounded-xl border border-white/15 bg-white/5 px-4 py-3 font-mono text-base outline-none focus:border-teal-brand/60" />
                    <button type="submit" disabled={busy || !value.trim()} className="min-w-20 rounded-xl bg-teal-brand px-4 text-sm font-bold text-black disabled:opacity-40">
                        {busy ? <LoaderCircle className="mx-auto h-4 w-4 animate-spin" /> : 'Apply'}
                    </button>
                </form>
            )}
            {error && <p role="alert" className="mt-2 text-sm text-red-300">{error}</p>}
        </div>
    )
}