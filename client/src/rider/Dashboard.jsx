import { useCallback, useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { CalendarOff, Navigation, Power } from 'lucide-react'
import { PrimaryButton, GhostButton } from '../components/ui'
import { useRider } from './RiderAuth'
import { riderApi } from './riderApi'
import JobCard from './JobCard'
import { ACTIVE_JOB_STATUSES, Card, Notice, Spinner, formatDate } from './riderUi'

const STATUS_COPY = {
  'active-offJob': ['Active', 'You are visible for new jobs.', 'bg-emerald-400/15 text-emerald-300'],
  'active-onJob': ['On a job', 'Finish your current job to go inactive.', 'bg-sky-400/15 text-sky-300'],
  inactive: ['Inactive', 'Go active to start receiving jobs.', 'bg-white/10 text-ink/70'],
  onleave: ['On leave', '', 'bg-amber-400/15 text-amber-300'],
}

const JOBS_REFRESH_MS = 30_000

export default function Dashboard() {
  const { serviceman, setServiceman, refresh } = useRider()
  const { location } = useOutletContext()
  const [jobs, setJobs] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const loadJobs = useCallback(async () => {
    try {
      const d = await riderApi.jobs()
      setJobs(d.jobs)
      setError('')
    } catch (err) {
      setError(err.message)
    }
  }, [])

  useEffect(() => {
    loadJobs()
    refresh().catch(() => {})
    const timer = setInterval(() => {
      loadJobs()
      refresh().catch(() => {})
    }, JOBS_REFRESH_MS)
    return () => clearInterval(timer)
  }, [loadJobs, refresh])

  const display = serviceman.displayStatus
  const [label, hint, tone] = STATUS_COPY[display] ?? STATUS_COPY.inactive
  const isActive = serviceman.status === 'active'
  const onLeave = display === 'onleave'

  const toggle = async () => {
    setBusy(true)
    setError('')
    try {
      const d = await riderApi.setStatus(isActive ? 'inactive' : 'active')
      setServiceman(d.serviceman)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const upcoming = (jobs ?? []).filter((j) => ACTIVE_JOB_STATUSES.includes(j.status))

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm text-ink/60">Hello,</p>
        <h1 className="text-2xl font-extrabold">{serviceman.name}</h1>
      </div>

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 basis-48">
            <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${tone}`}>{label}</span>
            <p className="mt-3 text-sm text-ink/70">
              {onLeave && serviceman.currentLeave
                ? `${serviceman.currentLeave.reason} · until ${formatDate(serviceman.currentLeave.endDate)}`
                : hint}
            </p>
          </div>
          {onLeave ? (
            <Link to="/rider/leaves" className="shrink-0">
              <GhostButton className="min-h-11 px-4 py-2.5 text-sm"><CalendarOff className="h-4 w-4" />Manage leave</GhostButton>
            </Link>
          ) : isActive ? (
            <GhostButton onClick={toggle} disabled={busy || display === 'active-onJob'} className="min-h-11 shrink-0 px-4 py-2.5 text-sm disabled:opacity-40">
              <Power className="h-4 w-4" />Go inactive
            </GhostButton>
          ) : (
            <PrimaryButton onClick={toggle} disabled={busy} className="min-h-11 shrink-0 px-5 py-2.5 text-sm">
              <Power className="h-4 w-4" />Go active
            </PrimaryButton>
          )}
        </div>

        {isActive && (
          <p className={`mt-4 flex items-center gap-2 text-xs ${location.status === 'error' ? 'text-red-300' : 'text-ink/50'}`}>
            <Navigation className="h-3.5 w-3.5" />
            {location.status === 'sharing'
              ? `Sharing location · updated ${location.at.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`
              : location.status === 'error'
                ? location.error
                : 'Getting your location…'}
          </p>
        )}
      </Card>

      <Notice>{error}</Notice>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold">Your jobs</h2>
          <Link to="/rider/jobs" className="text-sm font-semibold text-teal-brand">View all</Link>
        </div>
        {jobs === null && !error ? (
          <div className="grid place-items-center py-10 text-teal-brand"><Spinner className="h-6 w-6" /></div>
        ) : upcoming.length === 0 ? (
          <Card className="text-center text-sm text-ink/60">No jobs assigned right now. New jobs appear here automatically.</Card>
        ) : (
          <div className="space-y-3">{upcoming.map((j) => <JobCard key={j._id} job={j} />)}</div>
        )}
      </section>
    </div>
  )
}
