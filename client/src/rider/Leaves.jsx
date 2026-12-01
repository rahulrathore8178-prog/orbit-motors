import { useCallback, useEffect, useState } from 'react'
import { PrimaryButton } from '../components/ui'
import { useRider } from './RiderAuth'
import { riderApi } from './riderApi'
import { Card, Field, FullSpinner, Notice, formatDate, inputCls } from './riderUi'

const STATUS_STYLE = {
  scheduled: 'bg-amber-400/15 text-amber-300',
  ongoing: 'bg-sky-400/15 text-sky-300',
  completed: 'bg-white/10 text-ink/60',
  cancelled: 'bg-white/10 text-ink/60',
}

// Leave runs from the start of the first day to the end of the last day, India time.
const dayStart = (d) => `${d}T00:00:00+05:30`
const dayEnd = (d) => `${d}T23:59:59+05:30`

const tomorrow = () => {
  const d = new Date(Date.now() + 86_400_000)
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d)
}

export default function Leaves() {
  const { refresh } = useRider()
  const [leaves, setLeaves] = useState(null)
  const [form, setForm] = useState({ startDate: '', endDate: '', reason: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    riderApi
      .leaves()
      .then((d) => setLeaves(d.leaves))
      .catch((err) => setError(err.message))
  }, [])
  useEffect(load, [load])

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    if (form.endDate < form.startDate) return setError('End date must be on or after the start date')
    setBusy(true)
    setError('')
    try {
      await riderApi.createLeave({ startDate: dayStart(form.startDate), endDate: dayEnd(form.endDate), reason: form.reason })
      setForm({ startDate: '', endDate: '', reason: '' })
      load()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const cancel = async (leave) => {
    if (!window.confirm('Cancel this leave?')) return
    setError('')
    try {
      await riderApi.cancelLeave(leave._id)
      load()
      refresh().catch(() => {})
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">Leave</h1>

      <Card>
        <h2 className="mb-4 font-bold">Request leave</h2>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="From">
              <input type="date" min={tomorrow()} value={form.startDate} onChange={set('startDate')} required className={inputCls} />
            </Field>
            <Field label="To">
              <input type="date" min={form.startDate || tomorrow()} value={form.endDate} onChange={set('endDate')} required className={inputCls} />
            </Field>
          </div>
          <Field label="Reason">
            <input value={form.reason} onChange={set('reason')} minLength={3} maxLength={200} required className={inputCls} />
          </Field>
          <Notice>{error}</Notice>
          <PrimaryButton type="submit" disabled={busy} className="w-full">{busy ? 'Submitting…' : 'Request leave'}</PrimaryButton>
        </form>
      </Card>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">Your leaves</h2>
        {leaves === null ? (
          <FullSpinner />
        ) : leaves.length === 0 ? (
          <Card className="text-center text-sm text-ink/60">No leaves yet.</Card>
        ) : (
          leaves.map((l) => (
            <Card key={l._id} className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold">{formatDate(l.startDate)} – {formatDate(l.endDate)}</p>
                <p className="mt-1 text-sm text-ink/60">{l.reason}</p>
                <span className={`mt-2 inline-block rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${STATUS_STYLE[l.status]}`}>{l.status}</span>
              </div>
              {(l.status === 'scheduled' || l.status === 'ongoing') && (
                <button onClick={() => cancel(l)} className="min-h-10 shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-500/10">Cancel</button>
              )}
            </Card>
          ))
        )}
      </section>
    </div>
  )
}
