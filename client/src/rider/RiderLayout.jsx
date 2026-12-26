import { NavLink, Navigate, Outlet } from 'react-router-dom'
import { Briefcase, CalendarOff, House, User } from 'lucide-react'
import { useRider } from './RiderAuth'
import { useLocationSharing } from './useLocationSharing'
import { Avatar } from './riderUi'
import { LogoMark } from '../components/ui'
import { LoaderScreen } from '../components/OrbitalLoader'
import { riderApi } from './riderApi'
import NotificationBell from '../components/NotificationBell'

const NAV = [
  ['/rider', 'Home', House, true],
  ['/rider/jobs', 'Jobs', Briefcase, false],
  ['/rider/leaves', 'Leave', CalendarOff, false],
  ['/rider/profile', 'Profile', User, false],
]

export default function RiderLayout() {
  const { serviceman, ready } = useRider()
  const location = useLocationSharing(Boolean(serviceman?.currentJob))

  if (!ready) return <LoaderScreen label="Loading" />
  if (!serviceman) return <Navigate to="/rider/login" replace />
  if (!serviceman.passwordSet) return <Navigate to="/rider/set-password" replace />

  return (
    <div className="min-h-app">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-black/60 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
        <div className="px-safe mx-auto flex max-w-2xl items-center justify-between py-3">
          <span className="flex items-center gap-2.5">
            <LogoMark className="h-7" />
            <span className="text-sm font-extrabold tracking-wide">ORBIT <span className="text-teal-brand">RIDER</span></span>
          </span>
          <NotificationBell source={{ list: riderApi.notifications, read: riderApi.readNotification }} />
          <NavLink to="/rider/profile" className="flex items-center gap-2" aria-label="Your profile">
            <span className="font-mono text-xs text-ink/50">{serviceman.staffId}</span>
            <Avatar src={serviceman.photoUrl} name={serviceman.name} className="h-8 w-8 text-xs" />
          </NavLink>
        </div>
      </header>

      <main className="px-safe mx-auto max-w-2xl pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-6">
        {location.status === 'error' && <p role="alert" className="mb-4 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{location.error}</p>}
        <Outlet />
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-white/10 bg-black/80 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl" aria-label="Rider navigation">
        <ul className="mx-auto grid max-w-2xl grid-cols-4 px-[env(safe-area-inset-left)]">
          {NAV.map(([to, label, Icon, end]) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex min-h-14 flex-col items-center justify-center gap-1 py-2 text-xs font-semibold transition ${isActive ? 'text-teal-brand' : 'text-ink/50 hover:text-ink'}`
                }
              >
                <Icon className="h-5 w-5" />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}