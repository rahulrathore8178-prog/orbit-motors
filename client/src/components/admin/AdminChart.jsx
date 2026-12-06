import { useEffect, useRef, useState } from 'react'
import { money } from './AdminUI'

const H = 210
const PAD = { top: 16, right: 14, bottom: 26, left: 50 }
const RANGES = [['daily', '14 days'], ['monthly', '6 months']]

const label = (key) =>
    new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', ...(key.length === 7 ? { month: 'short' } : { day: 'numeric', month: 'short' }) })
        .format(new Date(`${key.length === 7 ? `${key}-01` : key}T00:00:00Z`))

// Rounds up to 1, 2, 2.5, 5 or 10 times a power of ten so axis labels stay tidy.
function nice(v) {
    if (v <= 0) return 0
    const p = 10 ** Math.floor(Math.log10(v))
    const n = v / p
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p
}

function Toggle({ options, value, onChange, name, big }) {
    return (
        <div role="group" aria-label={name} className="flex rounded-full bg-white/5 p-1">
            {options.map(([key, text]) => (
                <button
                    key={key}
                    type="button"
                    aria-pressed={value === key}
                    onClick={() => onChange(key)}
                    className={`rounded-full font-semibold transition ${big ? 'min-h-10 px-4 text-sm' : 'min-h-8 px-3 text-xs'} ${value === key ? 'bg-teal-brand text-black' : 'text-ink/60 hover:text-ink'}`}
                >
                    {text}
                </button>
            ))}
        </div>
    )
}

/**
 * series: { daily: [{ key, ...numbers }], monthly: [...] }
 * modes:  [{ key, label, metric, money?, caption, detail?(bucket) }]  -> the switch above the chart
 */
export default function AdminChart({ series, modes, title }) {
    const box = useRef(null)
    const [width, setWidth] = useState(320)
    const [range, setRange] = useState('daily')
    const [modeKey, setModeKey] = useState(modes[0].key)
    const [picked, setPicked] = useState(null)
    const mode = modes.find((m) => m.key === modeKey)

    useEffect(() => {
        const observer = new ResizeObserver(([entry]) => setWidth(Math.max(240, entry.contentRect.width)))
        observer.observe(box.current)
        return () => observer.disconnect()
    }, [])

    const data = series[range]
    const values = data.map((d) => d[mode.metric])
    const format = (v) => (mode.money ? money(v) : `${v} ${v === 1 ? 'job' : 'jobs'}`)
    const total = values.reduce((a, b) => a + b, 0)
    const hi = nice(Math.max(...values, 0)) || (mode.money ? 100 : 4)
    const lo = -nice(-Math.min(...values, 0))
    const x = (i) => PAD.left + (i * (width - PAD.left - PAD.right)) / (data.length - 1)
    const y = (v) => PAD.top + (1 - (v - lo) / (hi - lo)) * (H - PAD.top - PAD.bottom)
    const line = values.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join(' ')
    const active = picked !== null && picked < data.length ? picked : data.length - 1
    const every = data.length > 7 ? Math.ceil(data.length / Math.max(2, Math.floor(width / 70))) : 1
    const ticks = lo < 0 ? [lo, 0, hi] : [0, hi / 2, hi]
    const tick = (v) => (mode.money ? `${v < 0 ? '-' : ''}₹${Math.abs(v).toLocaleString('en-IN', { notation: 'compact' })}` : v)

    const pick = (e) => {
        const left = e.clientX - e.currentTarget.getBoundingClientRect().left
        const i = Math.round(((left - PAD.left) / (width - PAD.left - PAD.right)) * (data.length - 1))
        setPicked(Math.min(data.length - 1, Math.max(0, i)))
    }
    const gradient = `fill-${modeKey}`

    return (
        <section className="glass-strong rounded-3xl p-5 sm:p-6" aria-label={title}>
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h2 className="text-xs font-semibold uppercase tracking-widest text-ink/50">{mode.caption}</h2>
                    <p className="mt-1 text-3xl font-extrabold tabular-nums">{format(total)}</p>
                    <p className="text-xs text-ink/50">{range === 'daily' ? 'Last 14 days' : 'Last 6 months'}</p>
                </div>
                {modes.length > 1 && <Toggle name="Chart" big options={modes.map((m) => [m.key, m.label])} value={modeKey} onChange={(k) => { setModeKey(k); setPicked(null) }} />}
            </div>

            <div ref={box} className="mt-4 text-teal-brand">
                <svg width={width} height={H} className="block touch-pan-y" onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setPicked(null)} role="img" aria-label={`${mode.caption} trend, total ${format(total)}`}>
                    <defs>
                        <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="currentColor" stopOpacity="0.28" />
                            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
                        </linearGradient>
                    </defs>
                    {ticks.map((t) => (
                        <g key={t}>
                            <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke="rgba(255,255,255,0.08)" />
                            <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end" fontSize="10" fill="rgba(255,255,255,0.45)">{tick(t)}</text>
                        </g>
                    ))}
                    <path d={`${line} L${x(data.length - 1)},${y(Math.max(lo, 0))} L${x(0)},${y(Math.max(lo, 0))} Z`} fill={`url(#${gradient})`} />
                    <path d={line} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
                    <line x1={x(active)} x2={x(active)} y1={PAD.top} y2={H - PAD.bottom} stroke="currentColor" strokeOpacity="0.35" strokeDasharray="3 4" />
                    <circle cx={x(active)} cy={y(values[active])} r="5" fill="currentColor" stroke="#0a0a0a" strokeWidth="2.5" />
                    {data.map((d, i) =>
                        (data.length - 1 - i) % every === 0 ? (
                            <text key={d.key} x={x(i)} y={H - 8} textAnchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'} fontSize="10" fill="rgba(255,255,255,0.45)">{label(d.key)}</text>
                        ) : null,
                    )}
                </svg>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-ink/60">
                    {label(data[active].key)} · <span className="font-bold text-ink">{format(values[active])}</span>
                    {mode.detail && <span className="text-ink/50"> · {mode.detail(data[active])}</span>}
                </p>
                <Toggle name="Range" options={RANGES} value={range} onChange={(v) => { setRange(v); setPicked(null) }} />
            </div>
        </section>
    )
}