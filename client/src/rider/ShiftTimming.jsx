import { useEffect, useState } from 'react'
import { Clock } from 'lucide-react'
import { PrimaryButton } from '../components/ui'
import { useRider } from './RiderAuth'
import { riderApi } from './riderApi'
import { Card, Field, Notice, Spinner, formatDate, inputCls, shiftLabel } from './riderUi'

const STATUS = {
    pending: ['Pending', 'bg-amber-400/15 text-amber-300'],
    approved: ['Approved', 'bg-emerald-400/15 text-emerald-300'],
    rejected: ['Rejected', 'bg-red-400/15 text-red-300'],
}

export default function ShiftTiming() {
    const { refresh } = useRider()
    const [data, setData] = useState(null)
    const [open, setOpen] = useState(false)
    const [toStart, setToStart] = useState(null)
    const [reason, setReason] = useState('')
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')

    useEffect(() => {
        riderApi.shiftRequests().then(setData).catch((err) => setError(err.message))
        refresh().catch(() => { })
    }, [refresh])

    const run = async (action) => {
        setBusy(true)
        setError('')
        try {
            setData(await action())
            setOpen(false)
            setToStart(null)
            setReason('')
        } catch (err) {
            setError(err.message)
        } finally {
            setBusy(false)
        }
    }

    if (!data) return <Card>{error ? <Notice>{error}</Notice> : <div className="grid place-items-center py-6 text-teal-brand"><Spinner /></div>}</Card>

    const planned = data.upcoming?.start ?? data.current
    const pending = data.requests.some((r) => r.status === 'pending')

    return (
        <Card className="space-y-4">
            <div className="flex items-center gap-4">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-teal-brand/10 text-teal-brand"><Clock className="h-6 w-6" /></span>
                <div>
                    <h2 className="text-xs font-semibold uppercase tracking-widest text-ink/50">Your shift</h2>
                    <p className="text-xl font-extrabold">{shiftLabel(data.current)}</p>
                    {data.upcoming && <p className="text-xs text-teal-brand">{shiftLabel(data.upcoming.start)} from {formatDate(data.upcoming.from)}</p>}
                </div>
            </div>

            {!pending && !open && (
                <button type="button" onClick={() => setOpen(true)} className="min-h-11 w-full rounded-full border border-white/15 text-sm font-semibold transition hover:border-teal-brand/50 hover:bg-white/5">
                    Request a timing change
                </button>
            )}

            {open && (
                <form
                    onSubmit={(e) => {
                        e.preventDefault()
                        run(() => riderApi.requestShift({ toStart, ...(reason.trim() && { reason: reason.trim() }) }))
                    }}
                    className="space-y-4 border-t border-white/10 pt-4"
                >
                    <fieldset>
                        <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink/50">New 8 hour shift</legend>
                        <div className="grid grid-cols-2 gap-2">
                            {data.options.filter((h) => h !== planned).map((h) => (
                                <button
                                    key={h}
                                    type="button"
                                    aria-pressed={toStart === h}
                                    onClick={() => setToStart(h)}
                                    className={`min-h-11 rounded-2xl border text-sm font-semibold transition ${toStart === h ? 'border-teal-brand bg-teal-brand text-black' : 'border-white/10 bg-white/5 hover:border-teal-brand/50'}`}
                                >
                                    {shiftLabel(h)}
                                </button>
                            ))}
                        </div>
                    </fieldset>
                    <Field label="Reason (optional)">
                        <textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} rows={2} className={inputCls} />
                    </Field>
                    <div className="flex gap-3">
                        <button type="button" onClick={() => setOpen(false)} className="min-h-11 rounded-full px-5 text-sm font-semibold text-ink/60 hover:text-ink">Cancel</button>
                        <PrimaryButton type="submit" disabled={toStart === null || busy} className="flex-1">{busy ? 'Sending…' : 'Send for approval'}</PrimaryButton>
                    </div>
                </form>
            )}

            <Notice>{error}</Notice>

            {data.requests.length > 0 && (
                <div className="border-t border-white/10 pt-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-ink/50">Applications</h3>
                    <ul className="mt-1 divide-y divide-white/10">
                        {data.requests.map((r) => (
                            <li key={r._id} className="py-3 text-sm">
                                <div className="flex items-start justify-between gap-3">
                                    <p className="font-semibold">{shiftLabel(r.toStart)}</p>
                                    <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${STATUS[r.status][1]}`}>{STATUS[r.status][0]}</span>
                                </div>
                                <p className="text-xs text-ink/50">
                                    Applied {formatDate(r.createdAt)}
                                    {r.effectiveFrom ? ` · starts ${formatDate(r.effectiveFrom)}` : ''}
                                </p>
                                {r.adminNote && <p className="mt-1 text-xs text-ink/70">Admin: {r.adminNote}</p>}
                                {r.status === 'pending' && (
                                    <button type="button" disabled={busy} onClick={() => run(() => riderApi.withdrawShiftRequest(r._id))} className="mt-1 min-h-9 text-xs font-semibold text-red-300 hover:underline">
                                        Withdraw
                                    </button>
                                )}
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </Card>
    )
}