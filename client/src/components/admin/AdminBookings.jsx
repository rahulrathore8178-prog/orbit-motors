import { useEffect, useState } from 'react'
import { STATUS_STYLE, inr } from '../ui'
import { api } from '../../api'
import { useCatalog } from '../../catalog'
import { dayLabel } from '../../dates'
import ServiceDetails from '../ServiceDetails'
import { STAGE_FLOW, STAGE_LABEL, STAGE_STYLE } from '../../stages'

const STATUSES = ['pending', 'confirmed', 'completed', 'cancelled']
const ACTION_LABEL = { confirmed: 'Confirm', cancelled: 'Cancel' }
const PAYMENT_LABEL = { paid: 'Paid', refunded: 'Refunded', refund_pending: 'Refund failed' }
const paymentText = (b) => PAYMENT_LABEL[b.paymentStatus] ?? (b.paymentMethod === 'online' ? 'Awaiting payment' : 'Pay on service')
const selectCls = 'min-w-0 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm outline-none focus:border-teal-brand/60'
const ROW_COLS = 'xl:grid-cols-[9rem_1fr_1fr_1.4fr_8rem_11rem_auto] xl:gap-x-4'
const ACTION_BASE = 'min-h-10 rounded-full px-4 py-2 text-xs font-semibold transition disabled:opacity-50 xl:min-h-0 xl:px-3.5 xl:py-1.5'

function Cell({ label, children }) {
  return (
    <div className="min-w-0 break-words">
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink/40 xl:hidden">{label}</p>
      {children}
    </div>
  )
}

export default function AdminBookings({ onChange }) {
  const { cities, today } = useCatalog()
  const [filters, setFilters] = useState({ status: '', stage: '', city: '', date: '', q: '' })
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busyCode, setBusyCode] = useState('')
  const [riders, setRiders] = useState([])
  const [openCode, setOpenCode] = useState('')

  useEffect(() => {
    api.admin.servicemen().then(setRiders).catch(() => setRiders([]))
  }, [])
  useEffect(() => {
    const t = setTimeout(() => {
      setFilters((f) => ({ ...f, q: search.trim() }))
      setPage(1)
    }, 300)
    return () => clearTimeout(t)
  }, [search])

  useEffect(() => {
    let ignore = false
    const params = new URLSearchParams({ page })
    Object.entries(filters).forEach(([k, v]) => v && params.set(k, v))
    api.admin
      .bookings(params)
      .then((d) => !ignore && (setData(d), setError('')))
      .catch((e) => !ignore && setError(e.message))
    return () => {
      ignore = true
    }
  }, [filters, page])

  const setFilter = (key) => (e) => {
    setFilters((f) => ({ ...f, [key]: e.target.value }))
    setPage(1)
  }

  const changeStatus = async (b, status) => {
    if (status === 'cancelled' && !window.confirm(`Cancel booking ${b.code}?${b.paymentStatus === 'paid' ? ' The payment will be refunded.' : ''}`)) return
    await run(b.code, () => api.admin.setStatus(b.code, status))
  }

  // Only for a customer who never answers; the reason is saved in the service timeline.
  const forceComplete = (b) => {
    const reason = window.prompt(`Complete ${b.code} without the customer's approval? Enter a reason:`)
    if (reason?.trim()) run(b.code, () => api.admin.forceComplete(b.code, reason.trim()))
  }

  const retryRefund = (b) => run(b.code, () => api.admin.retryRefund(b.code))
  const assignRider = (b, servicemanId) => servicemanId && run(b.code, () => api.admin.assignRider(b.code, servicemanId))

  const run = async (code, action) => {
    setBusyCode(code)
    try {
      const updated = await action()
      setData((d) => ({ ...d, items: d.items.map((x) => (x.code === code ? updated : x)) }))
      setError('')
      onChange()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusyCode('')
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search code, name or phone"
          maxLength={80}
          className={`${selectCls} w-full min-w-0 sm:flex-[2_1_14rem] sm:w-auto`}
        />
        <select value={filters.status} onChange={setFilter('status')} className={`${selectCls} flex-[1_1_8rem]`} aria-label="Status">
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={filters.stage} onChange={setFilter('stage')} className={`${selectCls} flex-[1_1_8rem]`} aria-label="Stage">
          <option value="">All stages</option>
          {[...STAGE_FLOW, ['cancelled', 'Cancelled']].map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        <select value={filters.city} onChange={setFilter('city')} className={`${selectCls} flex-[1_1_8rem]`} aria-label="City">
          <option value="">All cities</option>
          {cities.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <input type="date" value={filters.date} onChange={setFilter('date')} className={`${selectCls} flex-[1_1_8rem]`} aria-label="Date" />
      </div>

      {error && <p role="alert" className="mt-4 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</p>}

      {/* Cards on phones and tablets, one aligned row per booking on wide desktops. */}
      <div className="glass-strong mt-4 overflow-hidden rounded-3xl">
        <div className={`${ROW_COLS} hidden border-b border-white/10 px-5 py-4 text-xs font-semibold uppercase tracking-wide text-ink/50 xl:grid`}>
          {['Booking', 'Customer', 'Service', 'When', 'Total', 'Rider', ''].map((h) => <span key={h}>{h}</span>)}
        </div>
        {data?.items.map((b) => {
          const busy = busyCode === b.code
          const assignable = b.canAssign
          return (
            <article key={b.code} className={`${ROW_COLS} grid gap-y-4 border-t border-white/10 p-5 text-sm first-of-type:border-t-0 md:grid-cols-2 xl:items-start`}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 md:col-span-2 xl:col-span-1 xl:block">
                <p className="font-mono font-bold tracking-wider">{b.code}</p>
                <span className={`inline-block rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide xl:mt-2 ${STAGE_STYLE[b.stage] ?? STATUS_STYLE[b.status]}`}>{STAGE_LABEL[b.stage] ?? b.status}</span>
              </div>
              <Cell label="Customer">
                <p className="font-semibold">{b.customerName}</p>
                <a href={`tel:${b.phone}`} className="inline-block py-1 text-ink/60 hover:text-teal-brand">{b.phone}</a>
              </Cell>
              <Cell label="Service">
                <p className="font-semibold">{b.serviceName}</p>
                <p className="text-ink/60">{b.carLabel}</p>
              </Cell>
              <Cell label="When">
                <p className="font-semibold">{dayLabel(b.date, today)}, {b.slotLabel}</p>
                <p className="text-ink/60">{b.address}, {b.city}</p>
              </Cell>
              <Cell label="Total">
                <p className="font-bold text-teal-brand">{inr(b.total)}</p>
                <p className={b.paymentStatus === 'refund_pending' ? 'font-semibold text-red-300' : 'text-ink/70'}>{paymentText(b)}</p>
              </Cell>
              <Cell label="Rider">
                {b.servicemanName && <p className="font-semibold">{b.servicemanName}</p>}
                {b.servicemanName && <p className="text-xs text-ink/60">{STAGE_LABEL[b.stage]}</p>}
                {assignable && (
                  <select
                    value=""
                    disabled={busy}
                    onChange={(e) => assignRider(b, e.target.value)}
                    aria-label={`Assign rider to ${b.code}`}
                    className={`${selectCls} mt-1 w-full max-w-64 py-2 text-xs`}
                  >
                    <option value="">{b.servicemanName ? 'Reassign…' : 'Assign rider…'}</option>
                    {riders.map((r) => (
                      <option key={r.id} value={r.id}>{r.name} ({r.staffId}){r.busy ? ' – on job' : r.status === 'active' ? '' : ` – ${r.status}`}</option>
                    ))}
                  </select>
                )}
                {!b.servicemanName && !assignable && <span className="text-ink/40">—</span>}
              </Cell>
              <div className="flex flex-wrap gap-2 md:col-span-2 xl:col-span-1 xl:justify-end">
                <button onClick={() => setOpenCode(openCode === b.code ? '' : b.code)} className={`${ACTION_BASE} border border-white/15 hover:bg-white/10`}>
                  {openCode === b.code ? 'Hide details' : 'Details'}
                </button>
                {b.canForceComplete && (
                  <button disabled={busy} onClick={() => forceComplete(b)} className={`${ACTION_BASE} bg-violet-400/20 text-violet-200 hover:bg-violet-400/30`}>
                    Force complete
                  </button>
                )}
                {b.paymentStatus === 'refund_pending' && (
                  <button disabled={busy} onClick={() => retryRefund(b)} className={`${ACTION_BASE} bg-red-500/20 text-red-300 hover:bg-red-500/30`}>
                    Retry refund
                  </button>
                )}
                {b.nextStatuses.map((s) => (
                  <button
                    key={s}
                    disabled={busy}
                    onClick={() => changeStatus(b, s)}
                    className={`${ACTION_BASE} ${s === 'cancelled' ? 'text-red-300 hover:bg-red-500/10' : 'bg-teal-brand text-black hover:brightness-110'}`}
                  >
                    {ACTION_LABEL[s]}
                  </button>
                ))}
              </div>
              {openCode === b.code && (
                <div className="md:col-span-2 xl:col-span-7">
                  <ServiceDetails b={b} audience="admin" />
                </div>
              )}
            </article>
          )
        })}
        {data && data.items.length === 0 && <p className="px-5 py-10 text-center text-ink/60">No bookings match these filters.</p>}
        {!data && !error && <p className="px-5 py-10 text-center text-ink/60">Loading…</p>}
      </div>

      {data && data.pages > 1 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-ink/60">
          <span>{data.total} bookings</span>
          <span className="flex items-center gap-3">
            <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="min-h-10 rounded-full px-4 py-1.5 font-semibold hover:bg-white/10 disabled:opacity-40">Previous</button>
            Page {data.page} of {data.pages}
            <button disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)} className="min-h-10 rounded-full px-4 py-1.5 font-semibold hover:bg-white/10 disabled:opacity-40">Next</button>
          </span>
        </div>
      )}
    </div>
  )
}