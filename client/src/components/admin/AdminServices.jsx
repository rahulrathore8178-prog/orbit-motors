import { useEffect, useState } from 'react'
import { api } from '../../api'
import AdminServiceStatus from './AdminServiceStatus'
import { ErrorNote, SubTabs } from './AdminUI'

const inputCls = 'w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2.5 text-sm outline-none focus:border-teal-brand/60 md:py-2'
const COLS = 'md:grid-cols-[1fr_6rem_6rem_5.5rem] md:items-center md:gap-x-4'

function Labelled({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink/40 md:hidden">{label}</span>
      {children}
    </label>
  )
}

function ServiceRow({ service, onSaved }) {
  const [price, setPrice] = useState(String(service.price))
  const [duration, setDuration] = useState(String(service.duration))
  const lines = (arr) => (arr ?? []).join('\n')
  const toList = (text) => text.split('\n').map((t) => t.trim()).filter(Boolean)
  const [includes, setIncludes] = useState(lines(service.includes))
  const [instructions, setInstructions] = useState(lines(service.riderInstructions))
  const [showDetails, setShowDetails] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const same = (text, arr) => JSON.stringify(toList(text)) === JSON.stringify(arr ?? [])
  const dirty =
    Number(price) !== service.price ||
    Number(duration) !== service.duration ||
    !same(includes, service.includes) ||
    !same(instructions, service.riderInstructions)

  const save = async () => {
    setBusy(true)
    setError('')
    try {
      onSaved(await api.admin.updateService(service.key, { price: Number(price), duration: Number(duration), includes: toList(includes), riderInstructions: toList(instructions) }))
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={`${COLS} grid grid-cols-2 gap-3 border-t border-white/10 p-5 text-sm first-of-type:border-t-0`}>
      <div className="col-span-2 md:col-span-1">
        <p className="font-semibold">{service.name}</p>
        <p className="text-ink/60">{service.blurb}</p>
        {error && <p role="alert" className="mt-1 text-xs text-red-300">{error}</p>}
      </div>
      <Labelled label="Price (₹)">
        <input type="number" inputMode="numeric" min={1} max={100000} value={price} onChange={(e) => setPrice(e.target.value)} className={inputCls} aria-label={`${service.name} price`} />
      </Labelled>
      <Labelled label="Minutes">
        <input type="number" inputMode="numeric" min={5} max={480} value={duration} onChange={(e) => setDuration(e.target.value)} className={inputCls} aria-label={`${service.name} duration`} />
      </Labelled>
      <div className="text-right">
        <button disabled={!dirty || busy} onClick={save} className="min-h-10 rounded-full bg-teal-brand px-5 py-2 text-xs font-bold text-black transition hover:brightness-110 disabled:opacity-30 md:min-h-0 md:px-4 md:py-1.5">
          {busy ? 'Saving…' : 'Save'}
        </button>
      </div>
      <div className="col-span-2 md:col-span-4">
        <button type="button" onClick={() => setShowDetails((v) => !v)} className="text-xs font-semibold text-teal-brand">
          {showDetails ? 'Hide' : 'Edit'} promises and rider checklist
        </button>
        {showDetails && (
          <div className="mt-3 grid gap-4 md:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink/50">Promised to the customer (one per line)</span>
              <textarea value={includes} onChange={(e) => setIncludes(e.target.value)} rows={5} className={inputCls} />
              <span className="mt-1 block text-xs text-ink/40">Shown in every portal. Copied onto each booking when it is made.</span>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink/50">Rider checklist (one per line)</span>
              <textarea value={instructions} onChange={(e) => setInstructions(e.target.value)} rows={5} className={inputCls} />
              <span className="mt-1 block text-xs text-ink/40">Shown to the rider and admin only. Not shown to customers.</span>
            </label>
          </div>
        )}
      </div>
    </div>
  )
}

export default function AdminServices() {
  const [services, setServices] = useState(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState('rates')

  useEffect(() => {
    api.admin.services().then(setServices).catch((e) => setError(e.message))
  }, [])

  const replace = (updated) => setServices((list) => list.map((s) => (s.key === updated.key ? updated : s)))

  return (
    <div className="space-y-5">
      <SubTabs label="Services section" value={tab} onChange={setTab} tabs={[['rates', 'Rates'], ['services', 'Services']]} />
      <ErrorNote>{error}</ErrorNote>
      {!services && !error && <p className="px-5 py-10 text-center text-ink/60">Loading…</p>}

      {services && tab === 'services' && <AdminServiceStatus services={services} onSaved={replace} />}

      {services && tab === 'rates' && (
        <div>
          <p className="mb-4 text-sm text-ink/60">Price is for a standard SUV; other cars apply their multiplier. Existing bookings keep the price they were made at.</p>
          <div className="glass-strong overflow-hidden rounded-3xl">
            <div className={`${COLS} hidden border-b border-white/10 px-5 py-4 text-xs font-semibold uppercase tracking-wide text-ink/50 md:grid`}>
              {['Service', 'Price (₹)', 'Minutes', ''].map((h, i) => <span key={h || i}>{h}</span>)}
            </div>
            {services.map((s) => (
              <ServiceRow key={`${s.key}-${s.price}-${s.duration}`} service={s} onSaved={replace} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}