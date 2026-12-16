import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { PrimaryButton, inr } from '../components/ui'
import Numpad, { applyKey } from './Numpad'
import { Notice, Spinner } from './riderUi'

// Bottom sheet with the amount display and numpad. `onSubmit(amount)` should throw on failure.
export default function WithdrawSheet({ open, available, minAmount, onClose, onSubmit }) {
    const [value, setValue] = useState('')
    const [error, setError] = useState('')
    const [busy, setBusy] = useState(false)

    useEffect(() => {
        if (open) {
            setValue('')
            setError('')
        }
    }, [open])

    // Physical keyboard works too, and the page behind stops scrolling while the sheet is open.
    useEffect(() => {
        if (!open) return
        const onKey = (e) => {
            if (e.key === 'Escape') onClose()
            else if (/^\d$/.test(e.key)) setValue((v) => applyKey(v, e.key))
            else if (e.key === 'Backspace') setValue((v) => applyKey(v, 'back'))
        }
        window.addEventListener('keydown', onKey)
        document.body.style.overflow = 'hidden'
        return () => {
            window.removeEventListener('keydown', onKey)
            document.body.style.overflow = ''
        }
    }, [open, onClose])

    if (!open) return null

    const amount = Number(value)
    const problem = !value ? '' : amount < minAmount ? `Minimum withdrawal is ${inr(minAmount)}` : amount > available ? `You only have ${inr(available)} available` : ''
    const valid = Boolean(value) && !problem

    const submit = async () => {
        setBusy(true)
        setError('')
        try {
            await onSubmit(amount)
            onClose()
        } catch (err) {
            setError(err.message)
        } finally {
            setBusy(false)
        }
    }

    return (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label="Withdraw money">
            <button type="button" aria-label="Close" onClick={onClose} className="animate-backdrop-in absolute inset-0 bg-black/70 backdrop-blur-sm" />

            <div className="animate-sheet-in relative w-full max-w-md rounded-t-[2rem] border border-white/10 bg-[#0d0d0d] px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3 sm:rounded-[2rem]">
                <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-white/15" />

                <div className="flex items-center justify-between">
                    <h2 className="text-lg font-extrabold">Withdraw money</h2>
                    <button type="button" onClick={onClose} aria-label="Close" className="grid h-10 w-10 place-items-center rounded-full bg-white/5 hover:bg-white/10">
                        <X className="h-5 w-5" />
                    </button>
                </div>

                <div className="py-6 text-center">
                    <p className={`flex items-baseline justify-center gap-1 font-extrabold tabular-nums ${value ? 'text-ink' : 'text-ink/25'}`}>
                        <span className="text-3xl text-ink/50">₹</span>
                        <span className="text-6xl tracking-tight">{value ? amount.toLocaleString('en-IN') : '0'}</span>
                    </p>
                    <p className={`mt-2 min-h-5 text-sm ${problem ? 'text-red-300' : 'text-ink/50'}`}>{problem || `Available ${inr(available)}`}</p>
                    {available >= minAmount && (
                        <button
                            type="button"
                            onClick={() => setValue(String(available))}
                            className="mt-3 min-h-9 rounded-full bg-teal-brand/10 px-4 text-xs font-bold text-teal-brand transition hover:bg-teal-brand/20"
                        >
                            Withdraw all {inr(available)}
                        </button>
                    )}
                </div>

                <Numpad value={value} onChange={setValue} />

                <div className="mt-4 space-y-3">
                    <Notice>{error}</Notice>
                    <PrimaryButton type="button" onClick={submit} disabled={!valid || busy} className="w-full">
                        {busy ? <Spinner /> : valid ? `Request ${inr(amount)}` : 'Enter an amount'}
                    </PrimaryButton>
                </div>
            </div>
        </div>
    )
}