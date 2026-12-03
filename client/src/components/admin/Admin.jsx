// src/components/Admin.jsx
import { useCallback, useEffect, useState } from 'react'
import { PrimaryButton, inr } from '../ui'
import { api } from '../../api'
import { AdminAuthProvider, useAdminAuth } from '../admin/AdminAuthContext'
import AdminAuthModal from './AdminAuthModal'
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

function AdminPanel() {
  const { admin, ready, logout } = useAdminAuth()
  const [tab, setTab] = useState('bookings')
  const [stats, setStats] = useState(null)
  const [modalOpen, setModalOpen] = useState(false)

  const loadStats = useCallback(() => api.admin.stats().then(setStats).catch(() => { }), [])

  useEffect(() => {
    if (admin) loadStats()
    else setStats(null)
  }, [admin, loadStats])

  // Show the sign-in modal whenever there's no admin session
  // (first visit, logout, or the session expiring while the page is open).
  useEffect(() => {
    if (ready) setModalOpen(!admin)
  }, [ready, admin])

  return (
    <section className="mx-auto min-h-[70vh] max-w-[1280px] px-5 pb-10 pt-32 lg:px-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Admin</h1>
        {admin && (
          <div className="flex items-center gap-3">
            <span className="text-sm text-ink/60">
              Signed in as <span className="font-semibold text-ink">{admin.name}</span>
            </span>
            <button
              onClick={logout}
              className="min-h-10 rounded-full border border-white/15 px-4 text-sm font-semibold text-ink/80 transition hover:border-white/30 hover:text-ink"
            >
              Sign out
            </button>
          </div>
        )}
      </div>

      {!ready ? null : !admin ? (
        <div className="glass-strong mt-8 rounded-3xl p-10 text-center">
          <p className="text-ink/70">Sign in with an admin account to continue.</p>
          <PrimaryButton className="mt-6" onClick={() => setModalOpen(true)}>Sign in</PrimaryButton>
        </div>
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

      <AdminAuthModal open={modalOpen && !admin} onClose={() => setModalOpen(false)} />
    </section>
  )
}

export default function Admin() {
  return (
    <AdminAuthProvider>
      <AdminPanel />
    </AdminAuthProvider>
  )
}