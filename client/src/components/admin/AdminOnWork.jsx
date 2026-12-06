import { useEffect, useState } from 'react'
import { api } from '../../api'
import { StatusPill, formatDateTime } from '../../rider/riderUi'
import ServiceDetails from '../ServiceDetails'
import { Avatar, Empty, ErrorNote } from './AdminUI'

export default function AdminOnWork() {
    const [items, setItems] = useState(null)
    const [error, setError] = useState('')
    const [open, setOpen] = useState('')

    useEffect(() => {
        const load = () => api.admin.work().then((d) => (setItems(d), setError(''))).catch((e) => setError(e.message))
        load()
        const timer = setInterval(load, 30_000)
        return () => clearInterval(timer)
    }, [])

    return (
        <div className="space-y-3">
            <ErrorNote>{error}</ErrorNote>
            {!items && !error && <p className="py-10 text-center text-ink/60">Loading…</p>}
            {items?.length === 0 && <Empty>No partner is on a job right now.</Empty>}
            {items?.map((w) => (
                <article key={w.jobCode} className="glass-strong rounded-3xl p-5">
                    <div className="flex flex-wrap items-center gap-4">
                        <Avatar src={w.rider.photoUrl} name={w.rider.name} className="h-12 w-12" />
                        <div className="min-w-0 flex-1 basis-48">
                            <p className="font-bold">{w.rider.name}</p>
                            <p className="text-xs text-ink/50"><span className="font-mono">{w.rider.staffId}</span> · {w.rider.city}</p>
                            <a href={`tel:${w.rider.phone}`} className="inline-block py-1 text-sm text-teal-brand">{w.rider.phone}</a>
                        </div>
                        <div className="text-right">
                            <StatusPill status={w.status} />
                            <p className="mt-1.5 text-xs text-ink/50">{w.startedAt ? `Started ${formatDateTime(w.startedAt)}` : ''}</p>
                        </div>
                    </div>
                    {w.booking && (
                        <div className="mt-4 grid gap-3 border-t border-white/10 pt-4 text-sm sm:grid-cols-3">
                            <div><p className="text-xs uppercase tracking-wide text-ink/40">Service</p><p className="font-semibold">{w.booking.serviceName}</p><p className="text-ink/60">{w.booking.carLabel}</p></div>
                            <div><p className="text-xs uppercase tracking-wide text-ink/40">Customer</p><p className="font-semibold">{w.booking.customerName}</p><a href={`tel:${w.booking.phone}`} className="text-ink/60 hover:text-teal-brand">{w.booking.phone}</a></div>
                            <div><p className="text-xs uppercase tracking-wide text-ink/40">Where &amp; when</p><p className="font-semibold">{w.booking.slotLabel}</p><p className="text-ink/60">{w.booking.address}, {w.booking.city}</p></div>
                        </div>
                    )}
                    {w.booking && (
                        <>
                            <button onClick={() => setOpen(open === w.jobCode ? '' : w.jobCode)} className="mt-4 min-h-10 rounded-full border border-white/15 px-5 text-xs font-semibold transition hover:bg-white/10">
                                {open === w.jobCode ? 'Hide service details' : 'Service details & photos'}
                            </button>
                            {open === w.jobCode && <div className="mt-4"><ServiceDetails b={w.booking} audience="admin" /></div>}
                        </>
                    )}
                </article>
            ))}
        </div>
    )
}