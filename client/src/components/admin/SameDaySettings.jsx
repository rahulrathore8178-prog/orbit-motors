import { useEffect, useState } from 'react'
import { api } from '../../api'
import { ErrorNote } from './AdminUI'

const NOTICE = [0, 30, 60, 90, 120, 180]
const label = (m) => (m === 0 ? 'No notice' : m < 60 ? `${m} min` : `${m / 60} hr`)

export default function SameDaySettings() {
    const [settings, setSettings] = useState(null)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState('')

    useEffect(() => { api.admin.bookingSettings().then(setSettings).catch((e) => setError(e.message)) }, [])

    const save = async (patch) => {
        setSaving(true)
        setError('')
        try {
            setSettings(await api.admin.updateBookingSettings(patch))
        } catch (e) {
            setError(e.message)
        } finally {
            setSaving(false)
        }
    }

    if (!settings) return <ErrorNote>{error}</ErrorNote>
    const { sameDayEnabled: on, leadMinutes } = settings

    return (
        <div className="panel-in glass-strong rounded-3xl p-5">
            <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                    <p className="font-bold">Same-day booking</p>
                    <p className="text-sm text-ink/60">{on ? 'Customers can book today. All cities.' : 'Bookings open from tomorrow. All cities.'}</p>
                </div>
                <button type="button" role="switch" aria-checked={on} aria-label="Same-day booking" disabled={saving}
                    onClick={() => save({ sameDayEnabled: !on })}
                    className={`relative h-8 w-14 shrink-0 rounded-full transition-colors duration-300 disabled:opacity-60 ${on ? 'bg-teal-brand' : 'bg-white/15'}`}>
                    <span className={`absolute left-1 top-1 h-6 w-6 rounded-full bg-white shadow transition-transform duration-300 ${on ? 'translate-x-6' : ''}`} />
                </button>
            </div>
            {on && (
                <div className="panel-in mt-4 border-t border-white/10 pt-4">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink/50">Minimum notice before a slot</p>
                    <div className="flex flex-wrap gap-2">
                        {NOTICE.map((m) => (
                            <button key={m} type="button" disabled={saving} aria-pressed={leadMinutes === m} onClick={() => save({ leadMinutes: m })}
                                className={`min-h-10 rounded-full px-4 text-sm font-semibold transition active:scale-95 ${leadMinutes === m ? 'bg-teal-brand text-black' : 'bg-white/5 text-ink/70 hover:bg-white/10'}`}>
                                {label(m)}
                            </button>
                        ))}
                    </div>
                </div>
            )}
            {error && <div className="mt-3"><ErrorNote>{error}</ErrorNote></div>}
        </div>
    )
}