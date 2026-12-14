import { mediaUrl } from '../api'
import { STAGE_FLOW, STAGE_LABEL, formatWhen } from '../stages'

// One component for the whole service record. Admin and customer pass the same booking object
// (the server just leaves private fields out), and `audience` only decides which sections are shown.

function Tracker({ stage }) {
    if (stage === 'cancelled') return <p className="rounded-xl bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-300">This booking was cancelled.</p>
    const shown = stage === 'awaiting_cash' ? 'awaiting_payment' : stage
    const current = STAGE_FLOW.findIndex(([key]) => key === shown)
    return (
        <ol className="flex items-start">
            {STAGE_FLOW.map(([key, label], i) => (
                <li key={key} className="relative flex min-w-0 flex-1 flex-col items-center text-center">
                    {i > 0 && <span className={`absolute right-1/2 top-3 h-0.5 w-full ${i <= current ? 'bg-teal-brand' : 'bg-white/15'}`} />}
                    <span className={`relative z-10 grid h-6 w-6 place-items-center rounded-full text-[0.65rem] font-bold ${i <= current ? 'bg-teal-brand text-black' : 'bg-white/10 text-ink/50'}`}>
                        {i < current ? '✓' : i + 1}
                    </span>
                    <span className={`mt-1.5 px-0.5 text-[0.68rem] font-semibold leading-tight ${i === current ? 'text-teal-brand' : 'text-ink/50'}`}>{label}</span>
                </li>
            ))}
        </ol>
    )
}

function Photos({ title, photos }) {
    if (!photos.length) return null
    return (
        <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink/50">{title}</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {photos.map((p) => (
                    <a key={`${p.phase}-${p.side}`} href={mediaUrl(p.url)} target="_blank" rel="noreferrer" className="block">
                        <img src={mediaUrl(p.url)} alt={`${p.phase} ${p.side}`} loading="lazy" className="aspect-4/3 w-full rounded-xl object-cover" />
                        <span className="mt-1 block text-center text-xs capitalize text-ink/60">{p.side}</span>
                    </a>
                ))}
            </div>
        </div>
    )
}

const List = ({ title, items }) =>
    items?.length ? (
        <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink/50">{title}</p>
            <ul className="space-y-1 text-sm text-ink/80">
                {items.map((t) => (
                    <li key={t} className="flex gap-2"><span className="text-teal-brand">•</span>{t}</li>
                ))}
            </ul>
        </div>
    ) : null

export default function ServiceDetails({ b, audience = 'customer' }) {
    const isAdmin = audience === 'admin'
    const before = b.photos.filter((p) => p.phase === 'before')
    const after = b.photos.filter((p) => p.phase === 'after')

    return (
        <div className="space-y-5 rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-left sm:p-5">
            <Tracker stage={b.stage} />

            {b.servicemanName && (
                <p className="text-sm text-ink/70">
                    Your rider: <span className="font-semibold text-ink">{b.servicemanName}</span>
                    {b.reworkCount > 0 && <span className="ml-2 text-orange-300">· {b.reworkCount} rework{b.reworkCount > 1 ? 's' : ''}</span>}
                </p>
            )}

            <List title="What we promised" items={b.includes} />
            {isAdmin && <List title="Rider checklist" items={b.riderInstructions} />}

            <Photos title="Before" photos={before} />
            <Photos title="After" photos={after} />
            {b.riderNote && <p className="text-sm text-ink/70"><span className="font-semibold text-ink">Rider note:</span> {b.riderNote}</p>}

            <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink/50">Timeline</p>
                <ol className="space-y-2 text-sm">
                    {b.stageHistory.length === 0 && <li className="text-ink/50">No history recorded for this older booking.</li>}
                    {b.stageHistory.map((h, i) => (
                        <li key={i} className="flex flex-wrap items-baseline gap-x-2">
                            <span className="font-semibold">{STAGE_LABEL[h.stage] ?? h.stage}</span>
                            <span className="text-xs text-ink/50">{formatWhen(h.at)}</span>
                            {isAdmin && h.byName && <span className="text-xs text-ink/50">· {h.byName} ({h.by})</span>}
                            {h.note && <span className="w-full text-ink/60">{h.note}</span>}
                        </li>
                    ))}
                </ol>
            </div>
        </div>
    )
}