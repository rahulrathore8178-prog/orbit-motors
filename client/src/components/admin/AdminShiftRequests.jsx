import { useEffect, useState } from 'react'
import { api, mediaUrl } from '../../api'

const STYLE = {
    pending: 'bg-amber-400/15 text-amber-300',
    approved: 'bg-emerald-400/15 text-emerald-300',
    rejected: 'bg-red-400/15 text-red-300',
}
const BTN = 'min-h-10 rounded-full px-5 text-xs font-semibold transition disabled:opacity-50'

export default function AdminShiftRequests({ onChange }) {
    const [items, setItems] = useState(null)
    const [error, setError] = useState('')
    const [warning, setWarning] = useState('')
    const [busy, setBusy] = useState('')

    const load = () => api.admin.shiftRequests().then(setItems).catch((e) => setError(e.message))
    useEffect(() => {
        load()
    }, [])

    const decide = async (r, decision) => {
        const note = decision === 'rejected' ? window.prompt('Reason for rejecting (optional, the rider sees it):') : ''
        if (note === null) return
        setBusy(r.id)
        setError('')
        setWarning('')
        try {
            const { conflicts } = await api.admin.decideShift(r.id, { decision, ...(note.trim() && { note: note.trim() }) })
            if (conflicts.length) setWarning(`${r.rider.name} has jobs outside the new shift. Please reassign: ${conflicts.join(', ')}`)
            await load()
            onChange()
        } catch (e) {
            setError(e.message)
        } finally {
            setBusy('')
        }
    }

    return (
        <div className="space-y-3">
            {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</p>}
            {warning && <p role="status" className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">{warning}</p>}
            {!items && !error && <p className="py-10 text-center text-ink/60">Loading…</p>}
            {items?.length === 0 && <p className="glass-strong rounded-3xl px-5 py-10 text-center text-ink/60">No timing change applications yet.</p>}
            {items?.map((r) => (
                <article key={r.id} className="glass-strong flex flex-wrap items-center gap-4 rounded-3xl p-5">
                    {r.rider.photoUrl ? (
                        <img src={mediaUrl(r.rider.photoUrl)} alt="" className="h-12 w-12 rounded-full object-cover" />
                    ) : (
                        <span className="grid h-12 w-12 place-items-center rounded-full bg-teal-brand/15 font-extrabold text-teal-brand">{r.rider.name[0]}</span>
                    )}
                    <div className="min-w-0 flex-1 basis-60 text-sm">
                        <p className="font-bold">{r.rider.name} <span className="font-mono text-xs text-ink/50">{r.rider.staffId} · {r.rider.city}</span></p>
                        <p className="mt-0.5 text-ink/70">{r.from} <span className="text-teal-brand">→</span> <span className="font-semibold text-ink">{r.to}</span></p>
                        {r.reason && <p className="mt-0.5 text-xs text-ink/50">“{r.reason}”</p>}
                    </div>
                    {r.status === 'pending' ? (
                        <div className="flex gap-2">
                            <button disabled={busy === r.id} onClick={() => decide(r, 'approved')} className={`${BTN} bg-teal-brand text-black hover:brightness-110`}>Approve</button>
                            <button disabled={busy === r.id} onClick={() => decide(r, 'rejected')} className={`${BTN} text-red-300 hover:bg-red-500/10`}>Reject</button>
                        </div>
                    ) : (
                        <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${STYLE[r.status]}`}>{r.status}</span>
                    )}
                </article>
            ))}
        </div>
    )
}