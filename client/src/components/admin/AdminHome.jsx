import { useCallback, useEffect, useState } from 'react'
import { api } from '../../api'
import AdminBookings from './AdminBookings'
import AdminChart from './AdminChart'
import { SubTabs, Tile, money } from './AdminUI'
import { useSearchParams } from 'react-router-dom'

const BOOKING_TABS = [
    ['pending', 'Pending', 'booked'],
    ['assigned', 'Assigned', 'assigned'],
    ['ongoing', 'Ongoing', 'ongoing,awaiting_approval,awaiting_payment,awaiting_cash'],
    ['completed', 'Completed', 'completed'],
    ['cancelled', 'Cancelled', 'cancelled'],
]
const count = (stats, stages) => stages.split(',').reduce((sum, s) => sum + (stats?.stages?.[s] ?? 0), 0)

const MODES = [
    { key: 'performance', label: 'Orbit Motors', metric: 'revenue', money: true, caption: 'Revenue', detail: (b) => `${b.jobs} service${b.jobs === 1 ? '' : 's'}` },
    { key: 'profit', label: 'Profit', metric: 'profit', money: true, caption: 'Profit', detail: (b) => `${b.jobs} service${b.jobs === 1 ? '' : 's'}` },
]

export default function AdminHome({ stats, onChange }) {
    const [tab, setTab] = useState('pending')
    const [date, setDate] = useState('')
    const [analytics, setAnalytics] = useState(null)
    const [params, setParams] = useSearchParams()
    const booking = params.get('booking') ?? ''

    const loadAnalytics = useCallback(() => api.admin.analytics().then(setAnalytics).catch(() => { }), [])
    useEffect(() => {
        loadAnalytics()
    }, [loadAnalytics])

    const changed = () => {
        onChange()
        loadAnalytics()
    }
    const current = BOOKING_TABS.find(([key]) => key === tab)
    const t = analytics?.totals

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
                <Tile tone={count(stats, 'booked') ? 'alert' : 'plain'} label="Needs a rider" value={count(stats, 'booked')} hint="Pending bookings" />
                <Tile label="Today" value={stats?.today ?? '–'} hint="Services scheduled" />
                <Tile label="Ongoing" value={count(stats, 'ongoing,awaiting_approval,awaiting_payment,awaiting_cash')} hint="Being serviced now" />
                <Tile label="Completed" value={count(stats, 'completed')} hint="All time" />
                <Tile tone="gold" label="Revenue" value={t ? money(t.revenue) : '–'} hint={analytics ? `${money(analytics.month.revenue)} this month` : ''} />
                <Tile label="Profit" value={t ? money(t.profit) : '–'} hint={analytics ? `${money(analytics.month.profit)} this month` : ''} />
            </div>

            {analytics && (
                <div className="grid gap-4 xl:grid-cols-[1fr_20rem]">
                    <AdminChart title="Orbit Motors performance" series={analytics.series} modes={MODES} />
                    <div className="glass-strong rounded-3xl p-5 sm:p-6">
                        <h2 className="text-xs font-semibold uppercase tracking-widest text-ink/50">How profit is made</h2>
                        <dl className="mt-4 space-y-3 text-sm">
                            <div className="flex justify-between gap-3"><dt className="text-ink/70">Revenue</dt><dd className="font-bold tabular-nums">{money(t.revenue)}</dd></div>
                            <div className="flex justify-between gap-3"><dt className="text-ink/70">Rider pay</dt><dd className="font-bold tabular-nums text-red-300">− {money(t.rider)}</dd></div>
                            <div className="flex justify-between gap-3"><dt className="text-ink/70">Product cost <span className="text-ink/40">({money(analytics.productCost)} × {t.jobs})</span></dt><dd className="font-bold tabular-nums text-red-300">− {money(t.product)}</dd></div>
                            <div className="flex justify-between gap-3 border-t border-white/10 pt-3 text-base"><dt className="font-bold">Profit</dt><dd className="font-extrabold tabular-nums text-teal-brand">{money(t.profit)}</dd></div>
                        </dl>
                        <p className="mt-4 text-xs text-ink/40">Counted on completed services only.</p>
                    </div>
                </div>
            )}

            {stats?.unassignedToday > 0 && (
                <button
                    onClick={() => { setDate(stats.todayDate); setTab('pending') }}
                    className="panel-in flex w-full flex-wrap items-center justify-between gap-2 rounded-2xl border border-red-400/30 bg-red-500/10 px-5 py-4 text-left text-sm text-red-200 transition hover:bg-red-500/15"
                >
                    <span><span className="font-extrabold">{stats.unassignedToday}</span> booking{stats.unassignedToday === 1 ? '' : 's'} for today still {stats.unassignedToday === 1 ? 'needs' : 'need'} a rider.</span>
                    <span className="font-bold">Assign now →</span>
                </button>
            )}

            {stats?.unassignedTomorrow > 0 && tab !== 'pending' && (
                <button
                    onClick={() => { setDate(stats.tomorrow); setTab('pending') }}
                    className="flex w-full flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/30 bg-amber-500/10 px-5 py-4 text-left text-sm text-amber-200 transition hover:bg-amber-500/15"
                >
                    <span><span className="font-extrabold">{stats.unassignedTomorrow}</span> booking{stats.unassignedTomorrow === 1 ? '' : 's'} for tomorrow still {stats.unassignedTomorrow === 1 ? 'needs' : 'need'} a rider.</span>
                    <span className="font-bold">Assign now →</span>
                </button>
            )}

            <section aria-label="Bookings" className="space-y-4">
                <h2 className="text-lg font-bold">Services</h2>
                <SubTabs label="Service stage" value={tab} onChange={(k) => { setTab(k); if (k !== 'pending') setDate('') }} tabs={BOOKING_TABS.map(([key, label, stages]) => [key, label, key === 'cancelled' ? 0 : count(stats, stages)])} />
                {booking && <button onClick={() => setParams({})} className="text-sm text-teal-brand">Show all bookings</button>}
                <AdminBookings key={`${tab}-${date}-${booking}`} q={booking} stage={booking ? '' : current[2]} date={booking ? '' : date} onChange={changed} />
            </section>
        </div>
    )
}