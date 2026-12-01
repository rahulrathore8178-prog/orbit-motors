import { LoaderCircle } from 'lucide-react'

export const inputCls =
  'w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm outline-none transition placeholder:text-ink/30 focus:border-teal-brand/60'

export function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink/50">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-ink/40">{hint}</span>}
    </label>
  )
}

export function Notice({ kind = 'error', children }) {
  if (!children) return null
  const tone = kind === 'error' ? 'border-red-400/30 bg-red-500/10 text-red-300' : 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300'
  return (
    <p role={kind === 'error' ? 'alert' : 'status'} className={`rounded-xl border px-4 py-3 text-sm ${tone}`}>
      {children}
    </p>
  )
}

export const Card = ({ className = '', children }) => (
  <div className={`glass-strong min-w-0 break-words rounded-3xl p-5 ${className}`}>{children}</div>
)

export const Spinner = ({ className = 'h-5 w-5' }) => <LoaderCircle className={`animate-spin ${className}`} aria-label="Loading" />

export const FullSpinner = () => (
  <div className="grid min-h-[40vh] place-items-center text-teal-brand">
    <Spinner className="h-8 w-8" />
  </div>
)

export const JOB_STATUS_LABEL = {
  assigned: 'Assigned',
  inProgress: 'In progress',
  awaitingApproval: 'Awaiting approval',
  approved: 'Approved',
  rejected: 'Rejected',
  rework: 'Rework needed',
  cancelled: 'Cancelled',
}

export const JOB_STATUS_STYLE = {
  assigned: 'bg-amber-400/15 text-amber-300',
  inProgress: 'bg-sky-400/15 text-sky-300',
  awaitingApproval: 'bg-violet-400/15 text-violet-300',
  approved: 'bg-emerald-400/15 text-emerald-300',
  rejected: 'bg-red-400/15 text-red-300',
  rework: 'bg-orange-400/15 text-orange-300',
  cancelled: 'bg-white/10 text-ink/60',
}

export const StatusPill = ({ status }) => (
  <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${JOB_STATUS_STYLE[status] ?? 'bg-white/10'}`}>
    {JOB_STATUS_LABEL[status] ?? status}
  </span>
)

const IST = 'Asia/Kolkata'
export const formatDateTime = (iso) =>
  iso
    ? new Intl.DateTimeFormat('en-IN', { timeZone: IST, weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(iso))
    : '—'
export const formatDate = (iso) =>
  new Intl.DateTimeFormat('en-IN', { timeZone: IST, day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso))

export const ACTIVE_JOB_STATUSES = ['assigned', 'inProgress', 'rework']
