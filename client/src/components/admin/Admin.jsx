// src/components/admin/Admin.jsx
import { useCallback, useEffect, useState } from 'react'
import { Car, House, Tag, Users } from 'lucide-react'
import { PrimaryButton } from '../ui'
import { api } from '../../api'
import { AdminAuthProvider, useAdminAuth } from '../admin/AdminAuthContext'
import AdminAuthModal from './AdminAuthModal'
import AdminHome from './AdminHome'
import AdminPartners from './AdminPartners'
import AdminServices from './AdminServices'
import AdminCars from './AdminCars'
import { PageLoader } from '../OrbitalLoader'
import NotificationBell from '../NotificationBell'

// Top bar on desktop, bottom bar on phones. Same three sections either way.
const SECTIONS = [
  ['home', 'Home', House],
  ['partners', 'Manage partners', Users],
  ['services', 'Services & prices', Tag],
  ['cars', 'Cars & categories', Car],
]

function AdminPanel() {
  const { admin, ready, logout } = useAdminAuth()
  const [section, setSection] = useState('home')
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

  const badge = (key) => (key === 'partners' ? (stats?.shiftRequests ?? 0) + (stats?.withdrawals ?? 0) : key === 'home' ? stats?.stages?.booked ?? 0 : 0)

  return (
    <section className="mx-auto min-h-[70vh] max-w-[1280px] px-5 pb-28 pt-28 md:pb-10 md:pt-32 lg:px-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Admin</h1>
        {admin && (
          <div className="flex items-center gap-3">
            <NotificationBell source={api.admin.adminNotifications} onOpen={() => setSection('home')} />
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

      {!ready ? <PageLoader label="Loading admin" /> : !admin ? (
        <div className="glass-strong mt-8 rounded-3xl p-10 text-center">
          <p className="text-ink/70">Sign in with an admin account to continue.</p>
          <PrimaryButton className="mt-6" onClick={() => setModalOpen(true)}>Sign in</PrimaryButton>
        </div>
      ) : (
        <>
          <nav aria-label="Admin sections" className="mt-6 hidden gap-1 border-b border-white/10 md:flex">
            {SECTIONS.map(([key, label, Icon]) => (
              <button
                key={key}
                onClick={() => setSection(key)}
                aria-current={section === key ? 'page' : undefined}
                className={`-mb-px flex min-h-12 items-center gap-2.5 border-b-2 px-6 text-sm font-semibold transition ${section === key ? 'border-teal-brand text-teal-brand' : 'border-transparent text-ink/60 hover:text-ink'}`}
              >
                <Icon className="h-4 w-4" />
                {label}
                {badge(key) > 0 && <span className="rounded-full bg-teal-brand px-2 py-0.5 text-xs font-bold text-black">{badge(key)}</span>}
              </button>
            ))}
          </nav>

          <div key={section} className="panel-in mt-6">
            {section === 'home' && <AdminHome stats={stats} onChange={loadStats} />}
            {section === 'partners' && <AdminPartners stats={stats} onChange={loadStats} />}
            {section === 'services' && <AdminServices />}
            {section === 'cars' && <AdminCars />}
          </div>

          <nav aria-label="Admin sections" className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-black/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
            <ul className="mx-auto grid max-w-lg grid-cols-4">
              {SECTIONS.map(([key, label, Icon]) => (
                <li key={key}>
                  <button
                    onClick={() => { setSection(key); window.scrollTo({ top: 0 }) }}
                    aria-current={section === key ? 'page' : undefined}
                    className={`relative flex min-h-16 w-full flex-col items-center justify-center gap-1 text-[0.7rem] font-semibold transition ${section === key ? 'text-teal-brand' : 'text-ink/50'}`}
                  >
                    <span className="relative">
                      <Icon className="h-5 w-5" />
                      {badge(key) > 0 && <span className="absolute -right-3 -top-2 grid min-w-4 place-items-center rounded-full bg-teal-brand px-1 text-[0.6rem] font-bold text-black">{badge(key)}</span>}
                    </span>
                    {key === 'partners' ? 'Partners' : key === 'services' ? 'Services' : key === 'cars' ? 'Cars' : label}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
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