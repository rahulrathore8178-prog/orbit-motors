import { useState } from 'react'
import { Icon, SERVICE_ICONS } from '../ui'
import { ErrorNote } from './AdminUI'

const input = 'mt-1 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none focus:border-teal-brand/60'
const toList = (t) => t.split('\n').map((x) => x.trim()).filter(Boolean)

export default function ServiceForm({ service = {}, categories, onSave, onCancel }) {
    const [f, setF] = useState({
        name: service.name ?? '',
        category: service.category ?? '',
        prices: service.prices ?? {},
        duration: service.duration ?? '',
        blurb: service.blurb ?? '',
        icon: service.icon ?? 'Sparkles',
        image: service.image ?? '',
        sortOrder: service.sortOrder ?? 0,
        popular: service.popular ?? false,
        includes: (service.includes ?? []).join('\n'),
        riderInstructions: (service.riderInstructions ?? []).join('\n'),
        feeOn: service.doorstepFee?.enabled ?? false,
        feeAmount: service.doorstepFee?.amount ?? 0,
    })
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const set = (k) => (e) => setF((v) => ({ ...v, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))

    const submit = async (e) => {
        e.preventDefault()
        setBusy(true)
        setError('')
        const { feeOn, feeAmount, ...rest } = f
        try {
            await onSave({
                ...rest,
                prices: Object.fromEntries(Object.entries(f.prices).filter(([, v]) => v !== '').map(([k, v]) => [k, Number(v)])),
                duration: Number(f.duration),
                sortOrder: Number(f.sortOrder),
                includes: toList(f.includes),
                riderInstructions: toList(f.riderInstructions),
                doorstepFee: { enabled: feeOn, amount: Number(feeAmount) },
            })
        } catch (err) {
            setError(err.message)
            setBusy(false)
        }
    }

    const field = (label, key, props = {}) => (
        <label className="block text-xs font-semibold text-ink/50">
            {label}
            <input className={input} value={f[key]} onChange={set(key)} {...props} />
        </label>
    )
    const area = (label, key) => (
        <label className="block text-xs font-semibold text-ink/50">
            {label} (one per line)
            <textarea rows={6} className={input} value={f[key]} onChange={set(key)} />
        </label>
    )

    return (
        <form onSubmit={submit} className="space-y-4 p-5">
            <div className="grid gap-3 md:grid-cols-2">
                {field('Name', 'name', { required: true, minLength: 2, maxLength: 60 })}
                {field('Category', 'category', { maxLength: 30, placeholder: 'Exterior' })}
                {field('Minutes', 'duration', { type: 'number', required: true, min: 5, max: 480 })}
                {field('Short description', 'blurb', { maxLength: 120 })}
                {field('Image link (https)', 'image', { type: 'url', maxLength: 500 })}
                {field('Display order', 'sortOrder', { type: 'number', min: 0 })}
            </div>

            <div>
                <p className="mb-2 text-xs font-semibold text-ink/50">Price (₹) by car category. Leave empty if not offered.</p>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
                    {categories.map((c) => (
                        <label key={c.key} className="block text-xs font-semibold text-ink/50">
                            {c.label}
                            <input type="number" min={1} max={100000} className={input} value={f.prices[c.key] ?? ''}
                                onChange={(e) => setF((v) => ({ ...v, prices: { ...v.prices, [c.key]: e.target.value } }))} />
                        </label>
                    ))}
                </div>
            </div>

            <div>
                <p className="mb-2 text-xs font-semibold text-ink/50">Icon</p>
                <div className="flex flex-wrap gap-2">
                    {SERVICE_ICONS.map((name) => (
                        <button key={name} type="button" title={name} aria-label={name} aria-pressed={f.icon === name}
                            onClick={() => setF((v) => ({ ...v, icon: name }))}
                            className={`grid h-10 w-10 place-items-center rounded-xl ${f.icon === name ? 'bg-teal-brand text-black' : 'bg-white/10'}`}>
                            <Icon name={name} className="h-5 w-5" />
                        </button>
                    ))}
                </div>
            </div>

            <div className="flex flex-wrap items-center gap-5 text-sm">
                <label className="flex items-center gap-2"><input type="checkbox" checked={f.popular} onChange={set('popular')} /> Popular</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={f.feeOn} onChange={set('feeOn')} /> Charge doorstep fee</label>
                {f.feeOn && <div className="w-32">{field('Fee (₹)', 'feeAmount', { type: 'number', min: 0, required: true })}</div>}
            </div>

            <div className="grid gap-3 md:grid-cols-2">
                {area('Steps shown to customer', 'includes')}
                {area('Rider checklist', 'riderInstructions')}
            </div>

            <ErrorNote>{error}</ErrorNote>
            <div className="flex gap-3">
                <button disabled={busy} className="rounded-full bg-teal-brand px-5 py-2 text-xs font-bold text-black disabled:opacity-40">{busy ? 'Saving…' : 'Save'}</button>
                <button type="button" onClick={onCancel} className="text-xs font-semibold text-ink/60">Cancel</button>
            </div>
        </form>
    )
}