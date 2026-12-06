import { useEffect, useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { api } from '../../api'
import PartnerDetail from './PartnerDetail'
import { Avatar, Empty, ErrorNote, StateBadge, SubTabs, Tile, money } from './AdminUI'

const SORTS = [['name', 'Name'], ['lifetime', 'Highest earnings'], ['completed', 'Most jobs'], ['month', 'This month']]

export default function PartnerList() {
    const [riders, setRiders] = useState(null)
    const [error, setError] = useState('')
    const [q, setQ] = useState('')
    const [filter, setFilter] = useState('all')
    const [sort, setSort] = useState('name')
    const [openId, setOpenId] = useState('')

    const load = () => api.admin.riders().then(setRiders).catch((e) => setError(e.message))
    useEffect(() => {
        load()
    }, [])

    const shown = useMemo(() => {
        const needle = q.trim().toLowerCase()
        return (riders ?? [])
            .filter((r) => filter === 'all' || r.state === filter)
            .filter((r) => !needle || [r.name, r.staffId, r.phone, r.city].some((v) => v?.toLowerCase().includes(needle)))
            .sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : b[sort] - a[sort]))
    }, [riders, q, filter, sort])

    if (openId) return <PartnerDetail id={openId} onBack={() => { setOpenId(''); load() }} />

    const n = (state) => (riders ?? []).filter((r) => r.state === state).length

    return (
        <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Tile label="Partners" value={riders?.length ?? '–'} />
                <Tile label="Available" value={riders ? n('available') : '–'} />
                <Tile label="On a job" value={riders ? n('onJob') : '–'} />
                <Tile label="On leave" value={riders ? n('onleave') : '–'} />
            </div>

            <div className="flex flex-wrap gap-3">
                <label className="relative min-w-0 flex-[3_1_16rem]">
                    <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
                    <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, OM ID, phone or city" aria-label="Search partners" className="min-h-11 w-full rounded-full border border-white/10 bg-white/5 pl-11 pr-4 text-sm outline-none transition placeholder:text-ink/30 focus:border-teal-brand/60" />
                </label>
                <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort" className="min-h-11 flex-[1_1_10rem] rounded-full border border-white/10 bg-white/5 px-4 text-sm outline-none focus:border-teal-brand/60">
                    {SORTS.map(([k, t]) => <option key={k} value={k} className="bg-[#121212]">{t}</option>)}
                </select>
            </div>
            <SubTabs label="Partner filter" value={filter} onChange={setFilter} tabs={[['all', 'All'], ['available', 'Available'], ['onJob', 'On a job'], ['onleave', 'On leave'], ['suspended', 'Suspended']]} />

            <ErrorNote>{error}</ErrorNote>
            {!riders && !error && <p className="py-10 text-center text-ink/60">Loading…</p>}
            {riders && shown.length === 0 && <Empty>{riders.length ? 'No partner matches your search.' : 'No partners have registered yet.'}</Empty>}

            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {shown.map((r) => (
                    <button key={r.id} onClick={() => setOpenId(r.id)} className="glass-strong group rounded-3xl p-5 text-left transition hover:-translate-y-0.5 hover:border-teal-brand/40">
                        <div className="flex items-center gap-4">
                            <Avatar src={r.photoUrl} name={r.name} className="h-14 w-14 text-lg" />
                            <div className="min-w-0 flex-1">
                                <p className="truncate font-bold">{r.name}</p>
                                <p className="truncate text-xs text-ink/50"><span className="font-mono">{r.staffId}</span> · {r.city || 'No city'}</p>
                                <p className="text-xs text-ink/50">Shift {r.shiftLabel}</p>
                            </div>
                        </div>
                        <div className="mt-3"><StateBadge state={r.state} /></div>
                        <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-white/10 pt-4 text-center">
                            {[['Jobs done', r.completed], ['This month', money(r.month)], ['All time', money(r.lifetime)]].map(([k, v]) => (
                                <div key={k} className="min-w-0"><dd className="truncate text-base font-extrabold tabular-nums">{v}</dd><dt className="text-[0.7rem] uppercase tracking-wide text-ink/45">{k}</dt></div>
                            ))}
                        </dl>
                    </button>
                ))}
            </div>
        </div>
    )
}