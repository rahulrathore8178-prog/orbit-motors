import { useEffect, useState } from 'react'
import { STATUS_STYLE, inr } from './ui'
import { api } from '../api'
import { useCatalog } from '../catalog'
import { dayLabel } from '../dates'

const STATUSES = ['pending', 'confirmed', 'completed', 'cancelled']
const ACTION_LABEL = { confirmed: 'Confirm', completed: 'Complete', cancelled: 'Cancel' }
const PAYMENT_LABEL = { paid: 'Paid', refunded: 'Refunded', refund_pending: 'Refund failed' }
const paymentText = (b) => PAYMENT_LABEL[b.paymentStatus] ?? (b.paymentMethod === 'online' ? 'Awaiting payment' : 'Pay on service')
const selectCls = 'rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm outline-none focus:border-teal-brand/60'

export default function AdminBookings({ onChange }) {
  const { cities, today } = useCatalog()
  const [filters, setFilters] = useState({ status: '', city: '', date: '', q: '' })
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busyCode, setBusyCode] = useState('')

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

  const retryRefund = (b) => run(b.code, () => api.admin.retryRefund(b.code))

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
          className={`${selectCls} min-w-[14rem] flex-1`}
        />
        <select value={filters.status} onChange={setFilter('status')} className={selectCls} aria-label="Status">
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={filters.city} onChange={setFilter('city')} className={selectCls} aria-label="City">
          <option value="">All cities</option>
          {cities.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <input type="date" value={filters.date} onChange={setFilter('date')} className={selectCls} aria-label="Date" />
      </div>

      {error && <p role="alert" className="mt-4 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</p>}

      <div className="glass-strong mt-4 overflow-x-auto rounded-3xl">
        <table className="w-full min-w-[960px] text-left text-sm">
          <thead className="text-xs uppercase tracking-wide text-ink/50">
            <tr>
              {['Booking', 'Customer', 'Service', 'When', 'Total', 'Payment', 'Status', ''].map((h) => (
                <th key={h} className="px-5 py-4 font-semibold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data?.items.map((b) => (
              <tr key={b.code} className="border-t border-white/10 align-top">
                <td className="px-5 py-4 font-mono font-bold tracking-wider">{b.code}</td>
                <td className="px-5 py-4">
                  <p className="font-semibold">{b.customerName}</p>
                  <a href={`tel:${b.phone}`} className="text-ink/60 hover:text-teal-brand">{b.phone}</a>
                </td>
                <td className="px-5 py-4">
                  <p className="font-semibold">{b.serviceName}</p>
                  <p className="text-ink/60">{b.carLabel}</p>
                </td>
                <td className="px-5 py-4">
                  <p className="font-semibold">{dayLabel(b.date, today)}, {b.slotLabel}</p>
                  <p className="text-ink/60">{b.address}, {b.city}</p>
                </td>
                <td className="px-5 py-4 font-bold text-teal-brand">{inr(b.total)}</td>
                <td className={`px-5 py-4 ${b.paymentStatus === 'refund_pending' ? 'font-semibold text-red-300' : 'text-ink/70'}`}>{paymentText(b)}</td>
                <td className="px-5 py-4">
                  <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${STATUS_STYLE[b.status]}`}>{b.status}</span>
                </td>
                <td className="px-5 py-4">
                  <div className="flex flex-wrap justify-end gap-2">
                    {b.paymentStatus === 'refund_pending' && (
                      <button
                        disabled={busyCode === b.code}
                        onClick={() => retryRefund(b)}
                        className="rounded-full bg-red-500/20 px-3.5 py-1.5 text-xs font-semibold text-red-300 transition hover:bg-red-500/30 disabled:opacity-50"
                      >
                        Retry refund
                      </button>
                    )}
                    {b.nextStatuses.map((s) => (
                      <button
                        key={s}
                        disabled={busyCode === b.code}
                        onClick={() => changeStatus(b, s)}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${s === 'cancelled' ? 'text-red-300 hover:bg-red-500/10' : 'bg-teal-brand text-black hover:brightness-110'}`}
                      >
                        {ACTION_LABEL[s]}
                      </button>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {data && data.items.length === 0 && <p className="px-5 py-10 text-center text-ink/60">No bookings match these filters.</p>}
        {!data && !error && <p className="px-5 py-10 text-center text-ink/60">Loading…</p>}
      </div>

      {data && data.pages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm text-ink/60">
          <span>{data.total} bookings</span>
          <span className="flex items-center gap-3">
            <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-full px-4 py-1.5 font-semibold hover:bg-white/10 disabled:opacity-40">Previous</button>
            Page {data.page} of {data.pages}
            <button disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)} className="rounded-full px-4 py-1.5 font-semibold hover:bg-white/10 disabled:opacity-40">Next</button>
          </span>
        </div>
      )}
    </div>
  )
}
