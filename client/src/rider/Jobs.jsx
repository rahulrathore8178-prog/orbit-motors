import { useEffect, useState } from 'react'
import { riderApi } from './riderApi'
import JobCard from './JobCard'
import { Card, FullSpinner, Notice } from './riderUi'

const TABS = [
  ['assigned', 'Assigned', (j) => j.status === 'assigned'],
  ['ongoing', 'Ongoing', (j) => ['inProgress', 'rework'].includes(j.status)],
  ['review', 'Awaiting approval', (j) => j.status === 'awaitingApproval'],
  ['history', 'Completed', (j) => ['approved', 'rejected', 'cancelled'].includes(j.status)],
]

export default function Jobs() {
  const [jobs, setJobs] = useState(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState('assigned')

  useEffect(() => {
    riderApi
      .jobs()
      .then((d) => setJobs(d.jobs))
      .catch((err) => setError(err.message))
  }, [])

  const filter = TABS.find(([key]) => key === tab)[2]
  const visible = (jobs ?? []).filter(filter)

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

      <Notice>{error}</Notice>
      {jobs === null && !error ? (
        <FullSpinner />
      ) : visible.length === 0 ? (
        <Card className="text-center text-sm text-ink/60">Nothing here yet.</Card>
      ) : (
        <div className="space-y-3">{visible.map((j) => <JobCard key={j._id} job={j} />)}</div>
      )}
    </div>
  )
}