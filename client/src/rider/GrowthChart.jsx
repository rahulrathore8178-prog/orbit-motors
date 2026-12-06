import { useEffect, useRef, useState } from 'react'
import { inr } from '../components/ui'

const H = 190
const PAD = { top: 16, right: 12, bottom: 26, left: 44 }
const RANGES = [['daily', '14 days'], ['monthly', '6 months']]
const METRICS = [['earnings', 'Earnings'], ['jobs', 'Jobs']]

const label = (key) =>
    new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', ...(key.length === 7 ? { month: 'short' } : { day: 'numeric', month: 'short' }) })
        .format(new Date(`${key.length === 7 ? `${key}-01` : key}T00:00:00Z`))

function Toggle({ options, value, onChange, name }) {
    return (
        <div role="group" aria-label={name} className="flex rounded-full bg-white/5 p-1">
            {options.map(([key, text]) => (
                <button
                    key={key}
                    type="button"
                    aria-pressed={value === key}
                    onClick={() => onChange(key)}
                    className={`min-h-8 rounded-full px-3 text-xs font-semibold transition ${value === key ? 'bg-teal-brand text-black' : 'text-ink/60 hover:text-ink'}`}
                >
                    {text}
                </button>
            ))}
        </div>
    )
}

export default function GrowthChart({ series }) {
    const box = useRef(null)
    const [width, setWidth] = useState(320)
    const [range, setRange] = useState('daily')
    const [metric, setMetric] = useState('earnings')
    const [picked, setPicked] = useState(null)

    useEffect(() => {
        const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
        observer.observe(box.current)
        return () => observer.disconnect()
    }, [])

    const data = series[range]
    const money = metric === 'earnings'
    const format = (v) => (money ? inr(v) : `${v} ${v === 1 ? 'job' : 'jobs'}`)
    const total = data.reduce((sum, d) => sum + d[metric], 0)
    // Round the axis up to a multiple of 4 steps so gridline labels stay whole numbers.
    const step = money ? 100 : 1
    const max = Math.max(1, Math.ceil(Math.max(...data.map((d) => d[metric])) / (4 * step))) * 4 * step

    const x = (i) => PAD.left + (i * (width - PAD.left - PAD.right)) / (data.length - 1)
    const y = (v) => PAD.top + (1 - v / max) * (H - PAD.top - PAD.bottom)
    const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i)},${y(d[metric])}`).join(' ')
    const active = picked !== null && picked < data.length ? picked : data.length - 1
    const every = data.length > 7 ? Math.ceil(data.length / Math.max(2, Math.floor(width / 70))) : 1

    const pick = (e) => {
        const left = e.clientX - e.currentTarget.getBoundingClientRect().left
        const i = Math.round(((left - PAD.left) / (width - PAD.left - PAD.right)) * (data.length - 1))
        setPicked(Math.min(data.length - 1, Math.max(0, i)))
    }

    return (
        <section className="glass-strong rounded-3xl p-5" aria-label="Your growth">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h2 className="text-xs font-semibold uppercase tracking-widest text-ink/50">Your growth</h2>
                    <p className="mt-1 text-3xl font-extrabold tabular-nums">{format(total)}</p>
                    <p className="text-xs text-ink/50">{range === 'daily' ? 'Last 14 days' : 'Last 6 months'}</p>
                </div>
                <Toggle name="Metric" options={METRICS} value={metric} onChange={setMetric} />
            </div>

            <div ref={box} className="relative mt-4 text-teal-brand">
                <svg width={width} height={H} className="block touch-pan-y" onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setPicked(null)} role="img" aria-label={`${money ? 'Earnings' : 'Jobs'} trend, total ${format(total)}`}>
                    <defs>
                        <linearGradient id="growth-fill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="currentColor" stopOpacity="0.25" />
                            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
                        </linearGradient>
                    </defs>
                    {[0, 0.5, 1].map((f) => (
                        <g key={f}>
                            <line x1={PAD.left} x2={width - PAD.right} y1={y(max * f)} y2={y(max * f)} stroke="rgba(255,255,255,0.08)" />
                            <text x={PAD.left - 8} y={y(max * f) + 4} textAnchor="end" fontSize="10" fill="rgba(255,255,255,0.45)">
                                {money ? `₹${(max * f).toLocaleString('en-IN', { notation: 'compact' })}` : max * f}
                            </text>
                        </g>
                    ))}
                    <path d={`${line} L${x(data.length - 1)},${y(0)} L${x(0)},${y(0)} Z`} fill="url(#growth-fill)" />
                    <path d={line} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
                    <line x1={x(active)} x2={x(active)} y1={PAD.top} y2={y(0)} stroke="currentColor" strokeOpacity="0.35" strokeDasharray="3 4" />
                    <circle cx={x(active)} cy={y(data[active][metric])} r="5" fill="currentColor" stroke="#0a0a0a" strokeWidth="2.5" />
                    {data.map((d, i) =>
                        (data.length - 1 - i) % every === 0 ? (
                            <text key={d.key} x={x(i)} y={H - 8} textAnchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'} fontSize="10" fill="rgba(255,255,255,0.45)">
                                {label(d.key)}
                            </text>
                        ) : null,
                    )}
                </svg>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-ink/60">
                    {label(data[active].key)} · <span className="font-bold text-ink">{format(data[active][metric])}</span>
                </p>
                <Toggle name="Range" options={RANGES} value={range} onChange={(v) => { setRange(v); setPicked(null) }} />
            </div>
        </section>
    )
}