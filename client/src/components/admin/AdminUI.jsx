import { Avatar } from '../../rider/riderUi'

export { Avatar }

export const money = (n) => '₹' + Math.round(n).toLocaleString('en-IN')
export const shortDate = (iso) => new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short' }).format(new Date(iso))

// Pill tabs that scroll sideways on small screens. tabs: [key, label, count?]
export function SubTabs({ tabs, value, onChange, label }) {
    return (
        <div role="tablist" aria-label={label} className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            {tabs.map(([key, text, count]) => (
                <button
                    key={key}
                    role="tab"
                    aria-selected={value === key}
                    onClick={() => onChange(key)}
                    className={`flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-5 text-sm font-semibold transition ${value === key ? 'bg-teal-brand text-black shadow-[0_8px_24px_-10px_rgba(250,204,21,0.8)]' : 'bg-white/5 text-ink/70 hover:bg-white/10 hover:text-ink'}`}
                >
                    {text}
                    {count > 0 && <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${value === key ? 'bg-black/15' : 'bg-white/10'}`}>{count}</span>}
                </button>
            ))}
        </div>
    )
}

export function Tile({ label, value, hint, tone = 'plain' }) {
    const tones = {
        plain: 'glass-strong',
        gold: 'bg-gradient-to-br from-[#ffe066] to-teal-brand text-black shadow-[0_18px_40px_-18px_rgba(250,204,21,0.8)]',
        alert: 'border border-amber-400/30 bg-amber-500/10',
    }
    const dim = tone === 'gold' ? 'text-black/65' : 'text-ink/50'
    return (
        <div className={`min-w-0 rounded-3xl p-4 sm:p-5 ${tones[tone]}`}>
            <p className={`truncate text-xs font-semibold uppercase tracking-wide ${dim}`}>{label}</p>
            <p className="mt-1.5 truncate text-2xl font-extrabold tabular-nums">{value}</p>
            {hint && <p className={`mt-0.5 truncate text-xs ${dim}`}>{hint}</p>}
        </div>
    )
}

export const Empty = ({ children }) => <p className="glass-strong rounded-3xl px-5 py-12 text-center text-sm text-ink/60">{children}</p>

export const ErrorNote = ({ children }) =>
    children ? <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{children}</p> : null

const STATE = {
    available: ['Available', 'bg-emerald-400/15 text-emerald-300'],
    onJob: ['On a job', 'bg-sky-400/15 text-sky-300'],
    onleave: ['On leave', 'bg-amber-400/15 text-amber-300'],
    suspended: ['Suspended', 'bg-red-400/15 text-red-300'],
}
export const StateBadge = ({ state }) => (
    <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${STATE[state][1]}`}>{STATE[state][0]}</span>
)