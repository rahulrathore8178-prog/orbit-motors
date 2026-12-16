import { useCallback, useEffect, useState } from 'react'
import { api } from '../../api'
import { formatDateTime } from '../../rider/riderUi'
import { Avatar, Empty, ErrorNote, SubTabs, money } from './AdminUI'

const STATUS = {
    pending: 'bg-amber-400/15 text-amber-300',
    approved: 'bg-emerald-400/15 text-emerald-300',
    rejected: 'bg-red-400/15 text-red-300',
}

export default function AdminWithdrawals({ onChange }) {
    const [items, setItems] = useState(null)
    const [view, setView] = useState('pending')
    const [error, setError] = useState('')
    const [busy, setBusy] = useState('')

    const load = useCallback(() => api.admin.withdrawals().then(setItems).catch((e) => setError(e.message)), [])
    useEffect(() => {
        load()
    }, [load])

    const decide = async (w, decision) => {
        let note
        if (decision === 'approved') {
            if (!window.confirm(`Approve ${money(w.amount)} for ${w.rider.name}? It will be deducted from their wallet.`)) return
        } else {
            note = window.prompt(`Reject ${money(w.amount)} for ${w.rider.name}? Add a reason for the rider (optional):`)
            if (note === null) return
        }
        setBusy(w.id)
        setError('')
        try {
            await api.admin.decideWithdrawal(w.id, { decision, ...(note?.trim() && { note: note.trim() }) })
            await load()
            onChange?.()
        } catch (e) {
            setError(e.message)
        } finally {
            setBusy('')
        }
    }

    const pending = (items ?? []).filter((w) => w.status === 'pending')
    const history = (items ?? []).filter((w) => w.status !== 'pending')
    const list = view === 'pending' ? pending : history

    return (
        <div className="space-y-4">
            <SubTabs label="Payout filter" value={view} onChange={setView} tabs={[['pending', 'Pending', pending.length], ['history', 'History']]} />
            <ErrorNote>{error}</ErrorNote>
            {!items && !error && <p className="py-10 text-center text-ink/60">Loading…</p>}
            {items && list.length === 0 && <Empty>{view === 'pending' ? 'No withdrawal requests waiting.' : 'No decided requests yet.'}</Empty>}
            <div className="grid gap-3 lg:grid-cols-2">
                {list.map((w) => (
                    <article key={w.id} className="glass-strong flex flex-wrap items-center gap-4 rounded-3xl p-5">
                        <Avatar src={w.rider.photoUrl} name={w.rider.name} className="h-12 w-12" />
                        <div className="min-w-0 flex-1 basis-40 text-sm">
                            <p className="font-bold">{w.rider.name} <span className="font-mono text-xs font-normal text-ink/50">{w.rider.staffId}</span></p>
                            <p className="text-xl font-extrabold tabular-nums">{money(w.amount)}</p>
                            <p className="truncate text-xs text-ink/50">
                                {w.status === 'pending' ? `Requested ${formatDateTime(w.createdAt)}` : `${w.decidedBy ?? 'Admin'} · ${formatDateTime(w.decidedAt)}`}
                                {w.note && ` · ${w.note}`}
                            </p>
                        </div>
                        {w.status === 'pending' ? (
                            <div className="flex gap-2">
                                <button disabled={busy === w.id} onClick={() => decide(w, 'rejected')} className="min-h-10 rounded-full border border-red-400/30 px-4 text-sm font-semibold text-red-300 transition hover:bg-red-500/10 disabled:opacity-50">
                                    Reject
                                </button>
                                <button disabled={busy === w.id} onClick={() => decide(w, 'approved')} className="min-h-10 rounded-full bg-emerald-400 px-5 text-sm font-bold text-black transition hover:bg-emerald-300 disabled:opacity-50">
                                    Approve
                                </button>
                            </div>
                        ) : (
                            <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${STATUS[w.status]}`}>{w.status}</span>
                        )}
                    </article>
                ))}
            </div>
        </div>
    )
}