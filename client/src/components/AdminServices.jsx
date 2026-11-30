import { useEffect, useState } from 'react'
import { api } from '../api'

const inputCls = 'w-24 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none focus:border-teal-brand/60'

function ServiceRow({ service, onSaved }) {
  const [price, setPrice] = useState(String(service.price))
  const [duration, setDuration] = useState(String(service.duration))
  const [active, setActive] = useState(service.active)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const dirty = Number(price) !== service.price || Number(duration) !== service.duration || active !== service.active

  const save = async () => {
    setBusy(true)
    setError('')
    try {
      onSaved(await api.admin.updateService(service.key, { price: Number(price), duration: Number(duration), active }))
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <tr className="border-t border-white/10">
      <td className="px-5 py-4">
        <p className="font-semibold">{service.name}</p>
        <p className="text-ink/60">{service.blurb}</p>
        {error && <p role="alert" className="mt-1 text-xs text-red-300">{error}</p>}
      </td>
      <td className="px-5 py-4">
        <input type="number" min={1} max={100000} value={price} onChange={(e) => setPrice(e.target.value)} className={inputCls} aria-label={`${service.name} price`} />
      </td>
      <td className="px-5 py-4">
        <input type="number" min={5} max={480} value={duration} onChange={(e) => setDuration(e.target.value)} className={inputCls} aria-label={`${service.name} duration`} />
      </td>
      <td className="px-5 py-4">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4 accent-yellow-400" />
          Visible
        </label>
      </td>
      <td className="px-5 py-4 text-right">
        <button disabled={!dirty || busy} onClick={save} className="rounded-full bg-teal-brand px-4 py-1.5 text-xs font-bold text-black transition hover:brightness-110 disabled:opacity-30">
          {busy ? 'Saving…' : 'Save'}
        </button>
      </td>
    </tr>
  )
}

export default function AdminServices() {
  const [services, setServices] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api.admin.services().then(setServices).catch((e) => setError(e.message))
  }, [])

  const replace = (updated) => setServices((list) => list.map((s) => (s.key === updated.key ? updated : s)))

  return (
    <div>
      <p className="mb-4 text-sm text-ink/60">Price is for a standard SUV; other cars apply their multiplier. Existing bookings keep the price they were made at.</p>
      {error && <p role="alert" className="mb-4 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</p>}
      <div className="glass-strong overflow-x-auto rounded-3xl">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="text-xs uppercase tracking-wide text-ink/50">
            <tr>
              {['Service', 'Price (₹)', 'Minutes', 'Status', ''].map((h) => (
                <th key={h} className="px-5 py-4 font-semibold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {services?.map((s) => (
              <ServiceRow key={`${s.key}-${s.price}-${s.duration}-${s.active}`} service={s} onSaved={replace} />
            ))}
          </tbody>
        </table>
        {!services && !error && <p className="px-5 py-10 text-center text-ink/60">Loading…</p>}
      </div>
    </div>
  )
}
