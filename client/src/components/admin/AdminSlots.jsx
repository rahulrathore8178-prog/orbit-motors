import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../../api'
import { addDays } from '../../dates'
import { ErrorNote } from './AdminUI'

const toMinutes = (value) => {
    const [h, m] = value.split(':').map(Number)
    return h * 60 + m
}
const chip = 'min-h-10 rounded-full px-4 text-sm font-semibold transition active:scale-95 disabled:opacity-40'
const quiet = `${chip} bg-white/5 text-ink/70 hover:bg-white/10`
const field = 'min-h-11 w-full rounded-xl border border-white/10 bg-black/40 px-3 text-ink'

export default function AdminSlots() {
    const [config, setConfig] = useState(null)
    const [city, setCity] = useState('')
    const [mode, setMode] = useState('default') // 'default' = every day, 'date' = one date
    const [day, setDay] = useState('')
    const [slots, setSlots] = useState(null)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const [note, setNote] = useState('')
    const [times, setTimes] = useState({ start: '20:00', end: '21:00' })
    const latest = useRef('')

    const date = mode === 'date' ? day : ''

    useEffect(() => {
        api.config()
            .then((c) => {
                setConfig(c)
                setCity(c.cities[0])
                setDay(c.today)
            })
            .catch((e) => setError(e.message))
    }, [])

    const load = useCallback(() => {
        if (!city) return
        const key = `${city}|${date}`
        latest.current = key
        setError('')
        api.admin.slots(city, date)
            .then((r) => latest.current === key && setSlots(r.slots))
            .catch((e) => latest.current === key && setError(e.message))
    }, [city, date])

    useEffect(() => {
        setSlots(null)
        setNote('')
        load()
    }, [load])

    // Runs one change, then shows the fresh table. Returns true when it worked.
    const run = async (action, message = '') => {
        setBusy(true)
        setError('')
        setNote('')
        try {
            const result = await action()
            if (result?.slots) setSlots(result.slots)
            else load()
            setNote(message)
            return true
        } catch (e) {
            setError(e.message)
            return false
        } finally {
            setBusy(false)
        }
    }

    const saveRule = (slot, patch) => run(() => api.admin.saveSlotRule({ city, date, slotKey: slot.key, ...patch }))

    const remove = (slot) =>
        window.confirm(`Remove ${slot.label} for ALL cities and dates? Existing bookings are kept.`) &&
        run(() => api.admin.removeSlot(slot.key), 'Slot removed')

    const add = (e) => {
        e.preventDefault()
        if (!times.start || !times.end) return setError('Choose a start and end time')
        run(() => api.admin.addSlot({ start: toMinutes(times.start), end: toMinutes(times.end) }), 'Slot added to all cities')
    }

    const reset = () =>
        window.confirm(mode === 'date' ? 'Use the daily default for this date?' : 'Set every slot back to 1 and open?') &&
        run(() => api.admin.resetSlotRules(city, date), 'Reset done')

    const copy = (body, question, message) =>
        window.confirm(question) && run(() => api.admin.copySlotRules({ city, date, ...body }), message)

    if (!config) return <ErrorNote>{error}</ErrorNote>

    const lastDay = addDays(config.today, config.windowDays - 1)

    return (
        <div className="space-y-4">
            <div className="panel-in glass-strong space-y-3 rounded-3xl p-5">
                <div className="grid gap-3 sm:grid-cols-2">
                    <select aria-label="City" value={city} onChange={(e) => setCity(e.target.value)} className={field}>
                        {config.cities.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <div className="flex gap-2">
                        {[['default', 'Every day'], ['date', 'One date']].map(([key, text]) => (
                            <button key={key} type="button" aria-pressed={mode === key} onClick={() => setMode(key)}
                                className={mode === key ? `${chip} flex-1 bg-teal-brand text-black` : `${quiet} flex-1`}>
                                {text}
                            </button>
                        ))}
                    </div>
                </div>
                {mode === 'date' && (
                    <input type="date" aria-label="Date" value={day} min={config.today} max={lastDay}
                        onChange={(e) => e.target.value && setDay(e.target.value)} className={`panel-in ${field}`} />
                )}
                <p className="text-sm text-ink/60">
                    {mode === 'date' ? 'Changes here apply only to this date.' : 'The normal setting for every day, unless a date has its own.'}
                </p>
            </div>

            <ErrorNote>{error}</ErrorNote>
            {note && <p role="status" className="panel-in text-sm text-emerald-300">{note}</p>}
            {!slots && !error && <p className="py-8 text-center text-ink/60">Loading…</p>}

            {slots && (
                <div key={`${city}|${date}`} className="glass-strong overflow-hidden rounded-3xl">
                    {slots.length === 0 && <p className="p-6 text-center text-ink/60">No slots. Add one below.</p>}
                    {slots.map((s, i) => (
                        <div key={s.key} style={{ animationDelay: `${i * 35}ms` }}
                            className="panel-in flex flex-wrap items-center gap-3 border-t border-white/10 p-4 text-sm first:border-t-0">
                            <div className={`min-w-[9rem] flex-1 transition-opacity ${s.paused ? 'opacity-40' : ''}`}>
                                <p className="font-semibold">{s.label}</p>
                                <p className="text-xs text-ink/55">
                                    {s.paused ? 'Paused' : date ? `${s.booked} of ${s.capacity} booked` : `Limit ${s.capacity}`}
                                    {s.overridden && ' · changed for this date'}
                                </p>
                            </div>
                            <div className="flex items-center gap-1" role="group" aria-label={`Booking limit for ${s.label}`}>
                                <button type="button" aria-label="Decrease limit" disabled={busy || s.capacity <= 0}
                                    onClick={() => saveRule(s, { capacity: s.capacity - 1 })} className={quiet}>−</button>
                                <span className="w-8 text-center text-lg font-extrabold tabular-nums">{s.capacity}</span>
                                <button type="button" aria-label="Increase limit" disabled={busy || s.capacity >= 50}
                                    onClick={() => saveRule(s, { capacity: s.capacity + 1 })} className={quiet}>+</button>
                            </div>
                            <button type="button" disabled={busy} onClick={() => saveRule(s, { paused: !s.paused })}
                                className={s.paused ? `${chip} bg-teal-brand text-black` : quiet}>
                                {s.paused ? 'Resume' : 'Pause'}
                            </button>
                            <button type="button" disabled={busy} onClick={() => remove(s)}
                                className="min-h-10 px-2 text-xs font-semibold text-red-300 disabled:opacity-40">Remove</button>
                        </div>
                    ))}
                </div>
            )}

            {slots && (
                <div className="flex flex-wrap gap-2">
                    <button type="button" disabled={busy} onClick={reset} className={quiet}>Reset</button>
                    <button type="button" disabled={busy} className={quiet}
                        onClick={() => copy({ toCities: config.cities }, 'Copy these settings to all cities?', 'Copied to all cities')}>
                        Copy to all cities
                    </button>
                    {mode === 'date' && day < lastDay && (
                        <button type="button" disabled={busy} className={quiet}
                            onClick={() => copy(
                                { toDates: Array.from({ length: config.windowDays }, (_, i) => addDays(day, i + 1)).filter((d) => d <= lastDay) },
                                'Copy these settings to the following dates in the booking window?',
                                'Copied to the following dates',
                            )}>
                            Copy to later dates
                        </button>
                    )}
                </div>
            )}

            <form onSubmit={add} className="panel-in glass-strong rounded-3xl p-5">
                <p className="mb-3 font-bold">Add a slot timing</p>
                <div className="grid grid-cols-2 gap-3">
                    {['start', 'end'].map((k) => (
                        <label key={k} className="text-xs font-semibold uppercase tracking-wide text-ink/50">
                            {k === 'start' ? 'From' : 'To'}
                            <input type="time" step="300" required value={times[k]}
                                onChange={(e) => setTimes((t) => ({ ...t, [k]: e.target.value }))} className={`mt-1 ${field}`} />
                        </label>
                    ))}
                </div>
                <button type="submit" disabled={busy} className={`${chip} mt-3 bg-teal-brand text-black`}>+ Add slot</button>
            </form>
        </div>
    )
}