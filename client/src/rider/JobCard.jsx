import { Link } from 'react-router-dom'
import { ChevronRight, Clock, MapPin } from 'lucide-react'
import { StatusPill, formatDateTime } from './riderUi'

export default function JobCard({ job }) {
  return (
    <Link
      to={`/rider/jobs/${job._id}`}
      className="glass-strong flex items-center gap-4 rounded-3xl p-5 transition hover:-translate-y-0.5"
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-sm font-bold tracking-wider text-teal-brand">{job.jobCode}</span>
          <StatusPill status={job.status} />
        </div>
        <p className="mt-2 font-bold">{job.serviceName}</p>
        <p className="text-sm text-ink/60">{[job.vehicle?.make, job.vehicle?.model].filter(Boolean).join(' ') || 'Vehicle'}</p>
        <p className="mt-2 flex items-center gap-1.5 text-xs text-ink/60"><Clock className="h-3.5 w-3.5" />{formatDateTime(job.scheduledAt)}</p>
        {job.serviceLocation?.address && (
          <p className="mt-1 flex items-start gap-1.5 text-xs text-ink/60"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span className="truncate">{job.serviceLocation.address}</span></p>
        )}
      </div>
      <ChevronRight className="h-5 w-5 shrink-0 text-ink/40" />
    </Link>
  )
}
