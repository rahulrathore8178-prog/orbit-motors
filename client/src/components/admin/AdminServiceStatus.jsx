import { useState } from 'react'
import { api } from '../../api'
import PauseTag, { PAUSE_REASONS } from '../PauseTag'
import { ErrorNote } from './AdminUI'

const pill = 'rounded-full px-2.5 py-1 text-[0.65rem] font-extrabold uppercase tracking-wider'

function StatusRow({ service, onSaved }) {
    const [choosing, setChoosing] = useState(false)
    const [reason, setReason] = useState('coming_soon')
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const paused = Boolean(service.pausedReason)

    const save = async (patch) => {
        setBusy(true)
        setError('')
        try {
            onSaved(await api.admin.updateService(service.key, patch))
            setChoosing(false)
        } catch (e) {
            setError(e.message)
        } finally {
            setBusy(false)
        }
    }

    return (
        <div className="border-t border-white/10 p-5 text-sm first-of-type:border-t-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                    <p className="font-semibold">{service.name}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        {paused ? <PauseTag reason={service.pausedReason} /> : <span className={`${pill} bg-emerald-400/15 text-emerald-300`}>Live</span>}
                        {!service.active && <span className={`${pill} bg-white/10 text-ink/60`}>Hidden</span>}
                    </div>
                </div>
                <div className="flex items-center gap-4">
                    <label className="flex min-h-10 items-center gap-2">
                        <input type="checkbox" checked={service.active} disabled={busy} onChange={(e) => save({ active: e.target.checked })} className="h-5 w-5 accent-yellow-400 md:h-4 md:w-4" />
                        Visible
                    </label>
                    {paused ? (
                        <button disabled={busy} onClick={() => save({ pausedReason: null })} className="min-h-10 rounded-full bg-teal-brand px-5 text-xs font-bold text-black disabled:opacity-40">
                            {busy ? 'Saving…' : 'Continue'}
                        </button>
                    ) : (
                        <button disabled={busy} onClick={() => setChoosing((v) => !v)} className="min-h-10 rounded-full border border-white/15 px-5 text-xs font-bold hover:border-white/30">
                            Pause
                        </button>
                    )}
                </div>
            </div>

            {choosing && !paused && (
                <fieldset className="mt-4 rounded-2xl border border-white/10 bg-white/5 p-4">
                    <legend className="px-2 text-xs font-semibold uppercase tracking-wide text-ink/50">Why is it paused?</legend>
                    <div className="flex flex-wrap gap-x-6 gap-y-2">
                        {Object.entries(PAUSE_REASONS).map(([key, label]) => (
                            <label key={key} className="flex min-h-10 items-center gap-2">
                                <input type="radio" name={`reason-${service.key}`} checked={reason === key} onChange={() => setReason(key)} className="h-4 w-4 accent-yellow-400" />
                                {label}
                            </label>
                        ))}
                    </div>
                    <p className="mt-1 text-xs text-ink/40">Customers will see this on the service card and won’t be able to book it. Bookings already made are not affected.</p>
                    <div className="mt-3 flex gap-2">
                        <button disabled={busy} onClick={() => save({ pausedReason: reason })} className="min-h-10 rounded-full bg-teal-brand px-5 text-xs font-bold text-black disabled:opacity-40">
                            {busy ? 'Saving…' : 'Pause service'}
                        </button>
                        <button disabled={busy} onClick={() => setChoosing(false)} className="min-h-10 px-4 text-xs font-semibold text-ink/60">Cancel</button>
                    </div>
                </fieldset>
            )}
            {error && <div className="mt-3"><ErrorNote>{error}</ErrorNote></div>}
        </div>
    )
}

export default function AdminServiceStatus({ services, onSaved }) {
    return (
        <div>
            <p className="mb-4 text-sm text-ink/60">Pause a service to stop new bookings. It stays on the menu with the reason you choose.</p>
            <div className="glass-strong overflow-hidden rounded-3xl">
                {services.map((s) => <StatusRow key={s.key} service={s} onSaved={onSaved} />)}
            </div>
        </div>
    )
}