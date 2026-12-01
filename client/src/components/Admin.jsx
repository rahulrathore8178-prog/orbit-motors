import { useCallback, useEffect, useState } from 'react'
import { PrimaryButton, inr } from './ui'
import { api } from '../api'
import { useAuth } from '../auth'
import AdminBookings from './AdminBookings'
import AdminServices from './AdminServices'

const TABS = [
  ['bookings', 'Bookings'],
  ['services', 'Services & prices'],
]

function Stat({ label, value }) {
  return (
    <div className="glass rounded-2xl px-5 py-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-ink/50">{label}</p>
      <p className="mt-1 text-2xl font-extrabold text-teal-brand">{value}</p>
    </div>
  )
}

export default function Admin() {
  const { user, ready, openAuth } = useAuth()
  console.log('user', user)
  const [tab, setTab] = useState('bookings')
  const [stats, setStats] = useState(null)
  const isAdmin = user?.role === 'admin'

  const loadStats = useCallback(() => api.admin.stats().then(setStats).catch(() => {}), [])
  useEffect(() => {
    if (isAdmin) loadStats()
  }, [isAdmin, loadStats])

  return (
    <section className="mx-auto min-h-[70vh] max-w-[1280px] px-5 pb-10 pt-32 lg:px-10">
      <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Admin</h1>

      {!ready ? null : !user ? (
        <div className="glass-strong mt-8 rounded-3xl p-10 text-center">
          <p className="text-ink/70">Sign in with an admin account to continue.</p>
          <PrimaryButton className="mt-6" onClick={() => openAuth('login')}>Sign in</PrimaryButton>
        </div>
      ) : !isAdmin ? (
        <div className="glass-strong mt-8 rounded-3xl p-10 text-center text-ink/70">You don't have access to this page.</div>
      ) : (
        <>
          {stats && (
            <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <Stat label="Pending" value={stats.counts.pending} />
              <Stat label="Confirmed" value={stats.counts.confirmed} />
              <Stat label="Today" value={stats.today} />
              <Stat label="Upcoming" value={stats.upcoming} />
              <Stat label="Completed" value={stats.counts.completed} />
              <Stat label="Revenue" value={inr(stats.revenue)} />
            </div>
          )}

          <div className="no-scrollbar mt-8 flex gap-2 overflow-x-auto border-b border-white/10">
            {TABS.map(([key, label]) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={`-mb-px min-h-11 shrink-0 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold transition ${tab === key ? 'border-teal-brand text-teal-brand' : 'border-transparent text-ink/60 hover:text-ink'}`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="mt-6">
            {tab === 'bookings' ? <AdminBookings onChange={loadStats} /> : <AdminServices />}
          </div>
        </>
      )}
    </section>
  )
}
