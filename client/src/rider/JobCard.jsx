import { Link } from 'react-router-dom'
import { ChevronRight, Clock, Lock, MapPin } from 'lucide-react'
import { inr } from '../components/ui'
import { StatusPill, dayName, formatDateTime } from './riderUi'
import { modeLabel } from '../components/paymentMode'

export default function JobCard({ job, serial }) {
  return (
    <Link
      to={`/rider/jobs/${job._id}`}
      className="glass-strong flex items-center gap-4 rounded-3xl p-5 transition hover:-translate-y-0.5 hover:border-teal-brand/40"
    >
      {serial && (
        <span className="grid h-10 w-10 shrink-0 place-items-center self-start rounded-2xl bg-teal-brand/10 font-extrabold tabular-nums text-teal-brand">{serial}</span>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-sm font-bold tracking-wider text-teal-brand">{job.jobCode}</span>
          <StatusPill status={job.status} />
          {job.status === 'approved' && job.paymentMode && (
            <span className="rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-bold uppercase tracking-wide text-emerald-300">{modeLabel(job)}</span>
          )}
        </div>
        <div className="mt-2 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-bold">{job.serviceName}</p>
            <p className="text-sm text-ink/60">{[job.vehicle?.make, job.vehicle?.model].filter(Boolean).join(' ') || 'Vehicle'}</p>
          </div>
          {job.payout != null && <p className="shrink-0 text-lg font-extrabold tabular-nums">{inr(job.payout)}</p>}
        </div>
        <p className="mt-2 flex items-center gap-1.5 text-xs text-ink/60"><Clock className="h-3.5 w-3.5" />{formatDateTime(job.scheduledAt)}</p>
        {job.serviceLocation?.address && (
          <p className="mt-1 flex items-start gap-1.5 text-xs text-ink/60"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span className="truncate">{job.serviceLocation.address}</span></p>
        )}
        {job.locked && (
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/5 px-3 py-1 text-xs font-semibold text-ink/60">
            <Lock className="h-3 w-3" />Opens {dayName(job.scheduledAt)}
          </p>
        )}
      </div>
      <ChevronRight className="h-5 w-5 shrink-0 text-ink/40" />
    </Link>
  )
}