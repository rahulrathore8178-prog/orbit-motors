import { useEffect, useState } from 'react'
import { riderApi } from './riderApi'
import JobCard from './JobCard'
import { Card, FullSpinner, Notice, dayName } from './riderUi'

const TABS = [
  ['assigned', 'Assigned', (j) => j.status === 'assigned'],
  ['ongoing', 'Ongoing', (j) => ['inProgress', 'rework'].includes(j.status)],
  ['review', 'Pending', (j) => ['awaitingApproval', 'awaitingPayment', 'confirmCash'].includes(j.status)],
  ['history', 'Completed', (j) => ['approved', 'rejected', 'cancelled'].includes(j.status)],
]

export default function Jobs() {
  const [jobs, setJobs] = useState(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState('assigned')

  useEffect(() => {
    const load = () =>
      riderApi
        .jobs()
        .then((d) => {
          setJobs(d.jobs)
          setError('')
        })
        .catch((err) => setError(err.message))
    load()
    const timer = setInterval(() => document.visibilityState === 'visible' && load(), 15_000)
    return () => clearInterval(timer)
  }, [])

  const filter = TABS.find(([key]) => key === tab)[2]
  const history = tab === 'history'
  const visible = (jobs ?? [])
    .filter(filter)
    .sort((a, b) => (new Date(a.scheduledAt) - new Date(b.scheduledAt)) * (history ? -1 : 1))

  // Group by service day so each day reads as a numbered run sheet.
  const days = new Map()
  for (const job of visible) {
    const key = job.scheduledAt ? dayName(job.scheduledAt) : 'Unscheduled'
    days.set(key, [...(days.get(key) ?? []), job])
  }
  const today = dayName(new Date())
  const tomorrow = dayName(Date.now() + 86_400_000)
  const heading = (key) => (key === today ? `Today · ${key}` : key === tomorrow ? `Tomorrow · ${key}` : key)

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">Jobs</h1>
      <div className="grid grid-cols-4 gap-1 rounded-full bg-white/5 p-1">
        {TABS.map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`min-h-11 rounded-full px-1.5 py-2 text-[0.72rem] font-semibold leading-tight transition sm:text-sm ${tab === key ? 'bg-teal-brand text-black' : 'text-ink/60 hover:text-ink'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab !== 'review' && jobs?.some((j) => j.status === 'confirmCash') && (
        <button onClick={() => setTab('review')} className="w-full rounded-2xl bg-teal-brand px-4 py-3 text-left text-sm font-bold text-black">
          A cash payment is waiting for your confirmation →
        </button>
      )}

      <Notice>{error}</Notice>
      {jobs === null && !error ? (
        <FullSpinner />
      ) : visible.length === 0 ? (
        <Card className="text-center text-sm text-ink/60">Nothing here yet.</Card>
      ) : (
        [...days].map(([key, list]) => (
          <section key={key}>
            <h2 className="mb-3 flex items-center justify-between text-xs font-bold uppercase tracking-widest text-ink/50">
              {heading(key)}
              <span>{list.length} job{list.length === 1 ? '' : 's'}</span>
            </h2>
            <div className="space-y-3">{list.map((j, i) => <JobCard key={j._id} job={j} serial={history ? undefined : i + 1} />)}</div>
          </section>
        ))
      )}
    </div>
  )
}