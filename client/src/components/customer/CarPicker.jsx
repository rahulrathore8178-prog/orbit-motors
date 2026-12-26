import { useEffect, useState } from 'react'
import { Icon } from '../ui'
import { api } from '../../api'
import CarSearch from '../CarSearch'

const monogram = (name) => {
    const w = name.split(' ')
    return (w.length > 1 ? w[0][0] + w[1][0] : name.slice(0, 2)).toUpperCase()
}

const tileCls = (active) =>
    `flex min-w-0 flex-col items-center gap-2 rounded-2xl border px-1 py-2.5 sm:gap-2.5 sm:p-4 text-center transition hover:-translate-y-0.5 ${active
        ? 'border-teal-brand bg-teal-brand/10 shadow-lg shadow-teal-brand/15'
        : 'border-white/10 bg-white/5 hover:border-teal-brand/40 hover:bg-white/10'
    }`

const pillCls = (active) =>
    `min-h-10 shrink-0 rounded-full border px-4 py-1.5 text-sm font-semibold transition ${active
        ? 'border-teal-brand bg-teal-brand text-black'
        : 'border-white/10 bg-white/5 hover:border-teal-brand/40 hover:bg-white/10'
    }`

/**
 * Brand, then model. `value` is { brandId, modelId, label }; reuse it anywhere a car is chosen
 * (registration now, "add a car" and booking later).
 */
export default function CarPicker({ value, onChange }) {
    const { brandId, modelId } = value
    const [brands, setBrands] = useState(null)
    const [models, setModels] = useState(null)
    const [categories, setCategories] = useState([])
    const [error, setError] = useState('')
    const [query, setQuery] = useState('')
    const [cat, setCat] = useState('all')
    const [tick, setTick] = useState(0)

    useEffect(() => {
        let off = false
        api
            .brands()
            .then((d) => !off && setBrands(d.brands ?? []))
            .catch((e) => !off && setError(e.message))
        return () => { off = true }
    }, [tick])

    useEffect(() => {
        if (!brandId) return
        let off = false
        setModels(null)
        api
            .models(brandId)
            .then((d) => {
                if (off) return
                setModels(d.models ?? [])
                setCategories(d.categories ?? [])
            })
            .catch((e) => !off && setError(e.message))
        return () => { off = true }
    }, [brandId, tick])

    const retry = () => {
        setError('')
        setTick((t) => t + 1)
    }

    const pickBrand = (b) => {
        setQuery('')
        setCat('all')
        onChange({ ...value, brandId: b.id, modelId: '', label: '' })
    }

    if (error) {
        return (
            <div role="alert" className="rounded-2xl border border-red-400/30 bg-red-500/10 p-5 text-sm text-red-300">
                {error}{' '}
                <button onClick={retry} className="font-semibold text-teal-brand hover:underline">Try again</button>
            </div>
        )
    }

    /* ---- Step A: brand ---- */
    if (!brandId) {
        return (
            <div>
                <div className="mb-4">
                    <CarSearch onPick={(c) => onChange({ ...value, brandId: c.brandId, modelId: c.id, label: c.label })} />
                </div>
                <p className="mb-3 px-1 text-sm font-semibold text-ink/70">Or pick your car company</p>
                {!brands ? (
                    <div className="grid grid-cols-3 gap-3">
                        {Array.from({ length: 6 }).map((_, i) => (
                            <div key={i} className="h-28 animate-pulse rounded-2xl border border-white/10 bg-white/5" />
                        ))}
                    </div>
                ) : (
                    <div className="grid grid-cols-3 gap-2 sm:max-h-[22rem] sm:gap-3 sm:overflow-y-auto sm:pr-1">
                        {brands.map((b) => (
                            <button key={b.id} type="button" onClick={() => pickBrand(b)} className={tileCls(false)}>
                                <span className="grid h-12 w-12 place-items-center rounded-xl bg-white/10 text-base font-extrabold text-teal-brand">
                                    {monogram(b.name)}
                                </span>
                                <span className="w-full break-words text-[0.68rem] font-bold leading-tight min-[380px]:text-xs sm:text-sm">{b.name}</span>
                            </button>
                        ))}
                    </div>
                )}
            </div>
        )
    }

    /* ---- Step B: model ---- */
    const brand = brands?.find((b) => b.id === brandId)
    const q = query.trim().toLowerCase()
    const filtered = (models ?? []).filter((m) => (cat === 'all' || m.category === cat) && m.name.toLowerCase().includes(q))
    const groups = categories
        .map((c) => ({ ...c, items: filtered.filter((m) => m.category === c.id) }))
        .filter((g) => g.items.length)

    return (
        <div>
            <div className="mb-4 flex items-center justify-between gap-3">
                <p className="px-1 text-sm font-semibold text-ink/70">
                    Which {brand?.name ?? ''} model?
                </p>
                <button
                    type="button"
                    onClick={() => onChange({ ...value, brandId: '', modelId: '', label: '' })}
                    className="rounded-full px-3 py-1 text-sm font-semibold text-teal-brand transition hover:bg-teal-brand/10"
                >
                    Change brand
                </button>
            </div>

            <label className="mb-3 flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 focus-within:border-teal-brand/60">
                <Icon name="Car" className="h-5 w-5 text-teal-brand" />
                <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search your model"
                    maxLength={40}
                    className="w-full min-w-0 bg-transparent text-[0.95rem] font-medium outline-none placeholder:text-ink/40"
                />
            </label>

            {categories.length > 1 && (
                <div className="no-scrollbar mb-4 flex max-w-full gap-2 overflow-x-auto pb-1">
                    <button type="button" onClick={() => setCat('all')} className={pillCls(cat === 'all')}>All</button>
                    {categories.map((c) => (
                        <button key={c.id} type="button" onClick={() => setCat(c.id)} className={pillCls(cat === c.id)}>
                            {c.label}
                        </button>
                    ))}
                </div>
            )}

            {!models ? (
                <div className="space-y-2">
                    {Array.from({ length: 4 }).map((_, i) => (
                        <div key={i} className="h-14 animate-pulse rounded-xl border border-white/10 bg-white/5" />
                    ))}
                </div>
            ) : groups.length === 0 ? (
                <p className="text-sm text-ink/60">No models match your search.</p>
            ) : (
                <div className="space-y-5 sm:max-h-[20rem] sm:overflow-y-auto sm:pr-1">
                    {groups.map((g) => (
                        <div key={g.id}>
                            <p className="mb-2 px-1 text-sm font-semibold text-ink/50">{g.label}</p>
                            <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-2">
                                {g.items.map((m) => {
                                    const active = modelId === m.id
                                    return (
                                        <button
                                            key={m.id}
                                            type="button"
                                            onClick={() => onChange({ ...value, modelId: m.id, label: m.label })}
                                            className={`flex min-h-12 min-w-0 items-center gap-2 rounded-xl border px-3 py-3 text-left text-sm transition ${active
                                                ? 'border-teal-brand bg-teal-brand/10'
                                                : 'border-white/10 bg-white/5 hover:border-teal-brand/40 hover:bg-white/10'
                                                }`}
                                        >
                                            <span className="min-w-0 flex-1 break-words font-semibold">{m.name}</span>
                                            {active && <Icon name="Check" className="h-5 w-5 text-teal-brand" />}
                                        </button>
                                    )
                                })}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    )
}