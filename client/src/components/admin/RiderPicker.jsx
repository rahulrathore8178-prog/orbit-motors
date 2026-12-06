import { useState } from 'react'
import { api } from '../../api'

// Loads riders for this booking only when opened; busy or off-shift riders can't be picked.
export default function RiderPicker({ booking, disabled, onPick }) {
    const [open, setOpen] = useState(false)
    const [riders, setRiders] = useState(null)
    const [error, setError] = useState('')

    const toggle = () => {
        if (open) return setOpen(false)
        setOpen(true)
        setRiders(null)
        setError('')
        api.admin.bookingRiders(booking.code).then(setRiders).catch((e) => setError(e.message))
    }

    return (
        <div className="mt-1">
            <button
                type="button"
                disabled={disabled}
                aria-expanded={open}
                onClick={toggle}
                className="min-h-9 rounded-full border border-teal-brand/40 px-4 text-xs font-semibold text-teal-brand transition hover:bg-teal-brand/10 disabled:opacity-50"
            >
                {open ? 'Close' : booking.servicemanName ? 'Reassign' : 'Assign rider'}
            </button>
            {open && (
                <ul className="mt-2 max-h-64 max-w-72 space-y-1 overflow-y-auto rounded-2xl border border-white/10 bg-black/50 p-1.5">
                    {error && <li className="p-2 text-xs text-red-300">{error}</li>}
                    {!riders && !error && <li className="p-2 text-xs text-ink/50">Checking availability…</li>}
                    {riders?.length === 0 && <li className="p-2 text-xs text-ink/50">No riders registered in {booking.city}.</li>}
                    {riders?.map((r) => (
                        <li key={r.id}>
                            <button
                                type="button"
                                disabled={Boolean(r.reason)}
                                onClick={() => {
                                    setOpen(false)
                                    onPick(r.id)
                                }}
                                className="w-full rounded-xl px-3 py-2 text-left transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-transparent"
                            >
                                <span className="flex items-center justify-between gap-2">
                                    <span className="truncate text-xs font-bold">{r.name}</span>
                                    <span className={`shrink-0 text-xs font-semibold ${r.reason ? 'text-ink/60' : 'text-emerald-300'}`}>{r.reason ?? 'Free'}</span>
                                </span>
                                <span className="block text-xs text-ink/50">{r.shift} · {r.jobsThatDay} job{r.jobsThatDay === 1 ? '' : 's'} that day</span>
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    )
}