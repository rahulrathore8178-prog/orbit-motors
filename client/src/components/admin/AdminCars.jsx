import { useCallback, useEffect, useState } from 'react'
import { api } from '../../api'
import { ErrorNote, SubTabs } from './AdminUI'

const input = 'min-h-10 rounded-lg border border-white/10 bg-[#141414] px-3 text-sm outline-none focus:border-teal-brand/60'
const gold = 'min-h-10 rounded-full bg-teal-brand px-5 text-xs font-bold text-black disabled:opacity-40'

const Options = ({ categories }) => categories.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)

// One category, or the "add" row when there is no `category`.
function CategoryRow({ category, run }) {
    const blank = { label: category?.label ?? '', riderPayout: category?.riderPayout ?? 150 }
    const [f, setF] = useState(blank)

    const submit = async (e) => {
        e.preventDefault()
        const data = { label: f.label, riderPayout: Number(f.riderPayout) }
        const ok = await run(() => (category ? api.admin.updateCategory(category.key, data) : api.admin.addCategory(data)))
        if (ok && !category) setF(blank)
    }

    return (
        <form onSubmit={submit} className="flex flex-wrap items-end gap-3 p-4">
            <label className="min-w-0 flex-1 text-xs font-semibold text-ink/50">
                {category ? `${category.cars} cars` : 'New category'}
                <input required maxLength={40} className={`${input} mt-1 block w-full`} value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })} />
            </label>
            <label className="w-28 text-xs font-semibold text-ink/50">
                Rider pay (₹)
                <input required type="number" min={0} max={10000} className={`${input} mt-1 block w-full`} value={f.riderPayout} onChange={(e) => setF({ ...f, riderPayout: e.target.value })} />
            </label>
            <button className={gold}>{category ? 'Save' : '+ Add'}</button>
            {category && (
                <>
                    <button type="button" onClick={() => run(() => api.admin.updateCategory(category.key, { active: !category.active }))} className="min-h-10 text-xs font-semibold text-ink/70">
                        {category.active ? 'Hide' : 'Show'}
                    </button>
                    <button type="button" onClick={() => window.confirm(`Delete ${category.label}?`) && run(() => api.admin.removeCategory(category.key))} className="min-h-10 text-xs font-semibold text-red-300">
                        Delete
                    </button>
                </>
            )}
        </form>
    )
}

function CarRow({ car, categories, checked, onCheck, run }) {
    const [name, setName] = useState(car.modelName)
    const update = (patch) => run(() => api.admin.updateCar(car.id, patch))

    return (
        <div className={`flex flex-wrap items-center gap-3 p-4 text-sm ${car.active ? '' : 'opacity-50'}`}>
            <input type="checkbox" aria-label={`Select ${car.modelName}`} checked={checked} onChange={onCheck} />
            <span className="w-28 truncate text-ink/60">{car.brandName}</span>
            <input aria-label="Model name" maxLength={40} className={`${input} min-w-0 flex-1`} value={name} onChange={(e) => setName(e.target.value)}
                onBlur={() => name.trim() && name !== car.modelName && update({ modelName: name })} />
            <select aria-label="Category" className={input} value={car.category} onChange={(e) => update({ category: e.target.value })}>
                <Options categories={categories} />
            </select>
            <button onClick={() => update({ active: !car.active })} className="text-xs font-semibold text-ink/70">{car.active ? 'Hide' : 'Show'}</button>
            <button onClick={() => window.confirm(`Delete ${car.brandName} ${car.modelName}? Customers who saved it can't book with it.`) && run(() => api.admin.removeCar(car.id))}
                className="text-xs font-semibold text-red-300">Delete</button>
        </div>
    )
}

export default function AdminCars() {
    const [tab, setTab] = useState('cars')
    const [categories, setCategories] = useState([])
    const [list, setList] = useState(null)
    const [query, setQuery] = useState({ q: '', category: '', page: 1 })
    const [selected, setSelected] = useState([])
    const [add, setAdd] = useState({ brandName: '', modelName: '', category: '' })
    const [error, setError] = useState('')

    const load = useCallback(() => Promise.all([api.admin.categories(), api.admin.cars(new URLSearchParams(query))])
        .then(([c, l]) => { setCategories(c); setList(l) })
        .catch((e) => setError(e.message)), [query])

    useEffect(() => {
        setSelected([])
        const timer = setTimeout(load, 250)
        return () => clearTimeout(timer)
    }, [load])

    const run = async (action) => {
        setError('')
        try {
            await action()
            await load()
            return true
        } catch (e) {
            setError(e.message)
            return false
        }
    }

    const filter = (patch) => setQuery((v) => ({ ...v, page: 1, ...patch }))

    const addCar = async (e) => {
        e.preventDefault()
        const ok = await run(() => api.admin.addCar({ ...add, category: add.category || categories[0]?.key }))
        if (ok) setAdd({ ...add, modelName: '' })
    }

    return (
        <div className="space-y-5">
            <SubTabs label="Cars section" value={tab} onChange={setTab} tabs={[['cars', 'Cars', list?.total], ['categories', 'Categories', categories.length]]} />
            <ErrorNote>{error}</ErrorNote>

            {tab === 'categories' && (
                <div className="panel-in glass-strong divide-y divide-white/10 rounded-3xl">
                    {categories.map((c) => <CategoryRow key={`${c.key}-${c.label}-${c.riderPayout}`} category={c} run={run} />)}
                    <CategoryRow run={run} />
                </div>
            )}

            {tab === 'cars' && (
                <div className="panel-in space-y-4">
                    <form onSubmit={addCar} className="glass-strong flex flex-wrap gap-3 rounded-3xl p-4">
                        <input required maxLength={40} placeholder="Brand, e.g. Hyundai" className={`${input} min-w-0 flex-1`} value={add.brandName} onChange={(e) => setAdd({ ...add, brandName: e.target.value })} />
                        <input required maxLength={40} placeholder="Model, e.g. Creta" className={`${input} min-w-0 flex-1`} value={add.modelName} onChange={(e) => setAdd({ ...add, modelName: e.target.value })} />
                        <select aria-label="Category" className={input} value={add.category || categories[0]?.key || ''} onChange={(e) => setAdd({ ...add, category: e.target.value })}>
                            <Options categories={categories} />
                        </select>
                        <button className={gold} disabled={!categories.length}>+ Add car</button>
                    </form>

                    <div className="flex flex-wrap gap-3">
                        <input placeholder="Search cars" className={`${input} min-w-0 flex-1`} value={query.q} onChange={(e) => filter({ q: e.target.value })} />
                        <select aria-label="Filter by category" className={input} value={query.category} onChange={(e) => filter({ category: e.target.value })}>
                            <option value="">All categories</option>
                            <Options categories={categories} />
                        </select>
                        {selected.length > 0 && (
                            <select aria-label="Move selected cars" className={`${input} panel-in border-teal-brand`} value=""
                                onChange={async (e) => (await run(() => api.admin.moveCars(selected, e.target.value))) && setSelected([])}>
                                <option value="" disabled>Move {selected.length} to…</option>
                                <Options categories={categories} />
                            </select>
                        )}
                    </div>

                    {!list ? <p className="py-10 text-center text-ink/60">Loading…</p> : (
                        <div className="glass-strong divide-y divide-white/10 rounded-3xl">
                            {list.items.map((car) => (
                                <CarRow key={`${car.id}-${car.modelName}`} car={car} categories={categories} run={run} checked={selected.includes(car.id)}
                                    onCheck={() => setSelected((s) => (s.includes(car.id) ? s.filter((x) => x !== car.id) : [...s, car.id]))} />
                            ))}
                            {!list.items.length && <p className="p-8 text-center text-sm text-ink/60">No cars found.</p>}
                        </div>
                    )}

                    {list?.pages > 1 && (
                        <div className="flex items-center justify-center gap-4 text-sm">
                            <button disabled={query.page <= 1} onClick={() => filter({ page: query.page - 1 })} className="font-semibold text-teal-brand disabled:opacity-30">Previous</button>
                            <span className="text-ink/60">Page {query.page} of {list.pages}</span>
                            <button disabled={query.page >= list.pages} onClick={() => filter({ page: query.page + 1 })} className="font-semibold text-teal-brand disabled:opacity-30">Next</button>
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}