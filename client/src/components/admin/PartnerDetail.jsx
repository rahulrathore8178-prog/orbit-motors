import { useEffect, useState } from 'react'
import { ArrowLeft, Phone } from 'lucide-react'
import { api } from '../../api'
import { StatusPill, formatDate, formatDateTime } from '../../rider/riderUi'
import AdminChart from './AdminChart'
import { Avatar, ErrorNote, StateBadge, Tile, money } from './AdminUI'

const MODES = [
    { key: 'earnings', label: 'Earnings', metric: 'earnings', money: true, caption: 'Partner earnings' },
    { key: 'jobs', label: 'Jobs', metric: 'jobs', caption: 'Jobs completed' },
]
const SHIFT_STATUS = { pending: 'text-amber-300', approved: 'text-emerald-300', rejected: 'text-red-300' }

const Section = ({ title, children }) => (
    <section className="glass-strong rounded-3xl p-5">
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-widest text-ink/50">{title}</h3>
        {children}
    </section>
)
const Fact = ({ k, children }) => (
    <div className="min-w-0"><dt className="text-xs uppercase tracking-wide text-ink/40">{k}</dt><dd className="mt-0.5 break-words font-semibold">{children || '—'}</dd></div>
)

export default function PartnerDetail({ id, onBack }) {
    const [data, setData] = useState(null)
    const [error, setError] = useState('')
    const [busy, setBusy] = useState(false)

    const load = () => api.admin.rider(id).then(setData).catch((e) => setError(e.message))
    useEffect(() => {
        load()
    }, [id])

    const toggleSuspend = async () => {
        const r = data.rider
        if (!window.confirm(r.isSuspended ? `Reactivate ${r.name}?` : `Suspend ${r.name}? They can't log in or get new jobs.`)) return
        setBusy(true)
        try {
            await api.admin.suspendRider(id, !r.isSuspended)
            await load()
        } catch (e) {
            setError(e.message)
        } finally {
            setBusy(false)
        }
    }

    const back = (
        <button onClick={onBack} className="inline-flex min-h-11 items-center gap-1.5 text-sm text-ink/60 hover:text-ink"><ArrowLeft className="h-4 w-4" />All partners</button>
    )
    if (!data) return <div className="space-y-4">{back}{error ? <ErrorNote>{error}</ErrorNote> : <p className="py-10 text-center text-ink/60">Loading…</p>}</div>

    const { rider: r, dashboard: d, recentJobs, leaves, shiftRequests } = data
    return (
        <div className="space-y-5">
            {back}
            <ErrorNote>{error}</ErrorNote>

            <div className="glass-strong flex flex-wrap items-center gap-5 rounded-3xl p-5 sm:p-6">
                <Avatar src={r.photoUrl} name={r.name} className="h-20 w-20 text-2xl ring-4 ring-teal-brand/25" />
                <div className="min-w-0 flex-1 basis-56">
                    <h2 className="text-2xl font-extrabold">{r.name}</h2>
                    <p className="font-mono text-sm text-teal-brand">{r.staffId}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2"><StateBadge state={r.state} /><span className="text-xs text-ink/50">Shift {r.shiftLabel}{r.upcomingShift ? ` → ${r.upcomingShift.label} from ${formatDate(r.upcomingShift.from)}` : ''}</span></div>
                </div>
                <div className="flex gap-2">
                    <a href={`tel:${r.phone}`} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-teal-brand px-5 text-sm font-bold text-black"><Phone className="h-4 w-4" />Call</a>
                    <button disabled={busy} onClick={toggleSuspend} className={`min-h-11 rounded-full border px-5 text-sm font-semibold disabled:opacity-50 ${r.isSuspended ? 'border-emerald-400/40 text-emerald-300' : 'border-red-400/40 text-red-300'}`}>{r.isSuspended ? 'Reactivate' : 'Suspend'}</button>
                </div>
            </div>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Tile tone="gold" label="Today" value={money(d.earnings.today)} hint="Partner earnings" />
                <Tile label="Last 7 days" value={money(d.earnings.week)} />
                <Tile label="This month" value={money(d.earnings.month)} />
                <Tile label="All time" value={money(d.earnings.lifetime)} hint={`${d.counts.completed} jobs done`} />
                <Tile label="Upcoming" value={d.counts.upcoming} hint={`${d.counts.today} today · ${d.counts.tomorrow} tomorrow`} />
                <Tile label="In review" value={money(d.earnings.pending)} hint={`${d.counts.awaiting} awaiting approval`} />
                <Tile label="Small cars" value={d.split.small.jobs} hint={`${money(d.split.small.earnings)} earned`} />
                <Tile label="SUV & MUV" value={d.split.large.jobs} hint={`${money(d.split.large.earnings)} earned`} />
            </div>

            <AdminChart title="Partner performance" series={d.series} modes={MODES} />

            <div className="grid gap-4 lg:grid-cols-2">
                <Section title="Profile">
                    <dl className="grid grid-cols-2 gap-4 text-sm">
                        <Fact k="Mobile">{r.phone}</Fact>
                        <Fact k="City">{r.city}</Fact>
                        <Fact k="Experience">{r.experienceYears != null ? `${r.experienceYears}+ yr` : ''}</Fact>
                        <Fact k="Joined">{formatDate(r.joinedAt)}</Fact>
                        <Fact k="Last login">{r.lastLoginAt ? formatDateTime(r.lastLoginAt) : ''}</Fact>
                        <Fact k="Emergency">{r.emergencyContact ? `${r.emergencyContact.name || ''} ${r.emergencyContact.relation ? `(${r.emergencyContact.relation})` : ''} ${r.emergencyContact.phone}` : ''}</Fact>
                    </dl>
                </Section>

                <Section title="Leaves & shift applications">
                    {leaves.length + shiftRequests.length === 0 && <p className="text-sm text-ink/50">Nothing yet.</p>}
                    <ul className="divide-y divide-white/10 text-sm">
                        {leaves.slice(0, 4).map((l) => <li key={l.id} className="flex justify-between gap-3 py-2"><span>{formatDate(l.startDate)} → {formatDate(l.endDate)}<span className="block text-xs text-ink/50">{l.reason}</span></span><span className="shrink-0 text-xs font-bold uppercase text-ink/60">{l.status}</span></li>)}
                        {shiftRequests.map((s) => <li key={s.id} className="flex justify-between gap-3 py-2"><span>{s.to}<span className="block text-xs text-ink/50">from {s.from}</span></span><span className={`shrink-0 text-xs font-bold uppercase ${SHIFT_STATUS[s.status]}`}>{s.status}</span></li>)}
                    </ul>
                </Section>
            </div>

            <Section title="Recent jobs">
                {recentJobs.length === 0 && <p className="text-sm text-ink/50">No jobs yet.</p>}
                <ul className="divide-y divide-white/10 text-sm">
                    {recentJobs.map((j) => (
                        <li key={j.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                            <div className="min-w-0"><p className="font-semibold">{j.serviceName} <span className="font-normal text-ink/50">· {j.car}</span></p><p className="text-xs text-ink/50"><span className="font-mono">{j.jobCode}</span> · {formatDateTime(j.scheduledAt)}</p></div>
                            <div className="flex items-center gap-3"><span className="font-bold tabular-nums">{money(j.payout ?? 0)}</span><StatusPill status={j.status} /></div>
                        </li>
                    ))}
                </ul>
            </Section>
        </div>
    )
}