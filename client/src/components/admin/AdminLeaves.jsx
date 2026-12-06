import { useEffect, useState } from 'react'
import { api } from '../../api'
import { formatDate } from '../../rider/riderUi'
import { Avatar, Empty, ErrorNote, SubTabs } from './AdminUI'

const STATUS = {
    scheduled: 'bg-sky-400/15 text-sky-300',
    ongoing: 'bg-amber-400/15 text-amber-300',
    completed: 'bg-white/10 text-ink/60',
    cancelled: 'bg-red-400/15 text-red-300',
}

export default function AdminLeaves({ onChange }) {
    const [items, setItems] = useState(null)
    const [view, setView] = useState('active')
    const [error, setError] = useState('')
    const [busy, setBusy] = useState('')

    const load = () => api.admin.leaves().then(setItems).catch((e) => setError(e.message))
    useEffect(() => {
        load()
    }, [])

    const cancel = async (l) => {
        if (!window.confirm(`${l.status === 'ongoing' ? 'End' : 'Cancel'} ${l.rider.name}'s leave?`)) return
        setBusy(l.id)
        setError('')
        try {
            await api.admin.cancelLeave(l.id)
            await load()
            onChange?.()
        } catch (e) {
            setError(e.message)
        } finally {
            setBusy('')
        }
    }

    const active = (items ?? []).filter((l) => ['ongoing', 'scheduled'].includes(l.status))
    const past = (items ?? []).filter((l) => !['ongoing', 'scheduled'].includes(l.status))
    const list = view === 'active' ? active : past

    return (
        <div className="space-y-4">
            <SubTabs label="Leave filter" value={view} onChange={setView} tabs={[['active', 'Current & upcoming', active.length], ['past', 'History']]} />
            <ErrorNote>{error}</ErrorNote>
            {!items && !error && <p className="py-10 text-center text-ink/60">Loading…</p>}
            {items && list.length === 0 && <Empty>{view === 'active' ? 'No partner is on leave or has one planned.' : 'No past leaves yet.'}</Empty>}
            <div className="grid gap-3 lg:grid-cols-2">
                {list.map((l) => (
                    <article key={l.id} className="glass-strong flex flex-wrap items-center gap-4 rounded-3xl p-5">
                        <Avatar src={l.rider.photoUrl} name={l.rider.name} className="h-12 w-12" />
                        <div className="min-w-0 flex-1 basis-44 text-sm">
                            <p className="font-bold">{l.rider.name} <span className="font-mono text-xs font-normal text-ink/50">{l.rider.staffId}</span></p>
                            <p className="text-ink/70">{formatDate(l.startDate)} → {formatDate(l.endDate)}</p>
                            <p className="truncate text-xs text-ink/50">{l.reason}</p>
                        </div>
                        <div className="flex flex-col items-end gap-2">
                            <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${STATUS[l.status]}`}>{l.status}</span>
                            {['ongoing', 'scheduled'].includes(l.status) && (
                                <button disabled={busy === l.id} onClick={() => cancel(l)} className="min-h-9 text-xs font-semibold text-red-300 hover:underline disabled:opacity-50">
                                    {l.status === 'ongoing' ? 'End leave' : 'Cancel leave'}
                                </button>
                            )}
                        </div>
                    </article>
                ))}
            </div>
        </div>
    )
}