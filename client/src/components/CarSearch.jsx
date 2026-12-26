import { useEffect, useState } from 'react'
import { api } from '../api'
import { Icon } from './ui'

export default function CarSearch({ value, onPick }) {
    const [q, setQ] = useState('')
    const [results, setResults] = useState(null)
    const [error, setError] = useState('')

    useEffect(() => {
        setResults(null)
        setError('')
        if (q.trim().length < 2) return
        let off = false
        const timer = setTimeout(() => {
            api.searchCars(q.trim())
                .then((d) => !off && setResults(d.models))
                .catch((e) => !off && setError(e.message))
        }, 250)
        return () => { off = true; clearTimeout(timer) }
    }, [q])

    return (
        <div>
            <label className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 focus-within:border-teal-brand/60">
                <Icon name="Car" className="h-5 w-5 shrink-0 text-teal-brand" />
                <input value={q} onChange={(e) => setQ(e.target.value)} maxLength={40} aria-label="Search your car"
                    placeholder={value ? `${value.label} (${value.categoryLabel})` : 'Search your car, e.g. Creta'}
                    className="w-full min-w-0 bg-transparent text-sm font-medium outline-none placeholder:text-ink/50" />
            </label>
            {error && <p className="mt-2 text-sm text-red-300">{error}</p>}
            {results && (
                <ul className="panel-in mt-2 max-h-56 overflow-y-auto rounded-xl border border-white/10 bg-[#111]">
                    {results.map((c) => (
                        <li key={`${c.brandId}-${c.id}`}>
                            <button type="button" onClick={() => { onPick(c); setQ('') }}
                                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm hover:bg-white/10">
                                <span className="font-semibold">{c.label}</span>
                                <span className="text-xs text-ink/50">{c.categoryLabel}</span>
                            </button>
                        </li>
                    ))}
                    {!results.length && <li className="px-4 py-3 text-sm text-ink/60">No car found. Try another spelling.</li>}
                </ul>
            )}
        </div>
    )
}