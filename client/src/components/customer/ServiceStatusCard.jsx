import { useDispatch } from 'react-redux'
import { Link } from 'react-router-dom'
import { ArrowRight, BadgeCheck, CalendarCheck, ChevronRight, Droplets, Hourglass, UserCheck, Wallet } from 'lucide-react'
import { dayLabel } from '../../dates'
import { openService } from '../../redux/slices/bookingsSlice'
import { STAGE_LABEL, STAGE_STYLE } from '../../stages'
import { rise, useGsap } from '../../utils/motion'
import { PrimaryButton, inr } from '../ui'

// Most urgent first: things waiting on the customer come before things they only watch.
const PRIORITY = ['awaiting_approval', 'awaiting_payment', 'awaiting_cash', 'ongoing', 'assigned', 'booked']
const STEP = { booked: 0, assigned: 1, ongoing: 2, awaiting_approval: 3, awaiting_payment: 4, awaiting_cash: 4 }
const PROGRESS = ['Booked', 'Rider', 'Washing', 'Approval', 'Payment']

export const openBookings = (list, today) =>
    list
        .filter((b) => PRIORITY.includes(b.stage) && (!['booked', 'assigned'].includes(b.stage) || b.date >= today))
        .sort((a, b) => PRIORITY.indexOf(a.stage) - PRIORITY.indexOf(b.stage) || a.date.localeCompare(b.date))

function content(b, today) {
    const day = dayLabel(b.date, today)
    const when = ['Today', 'Tomorrow'].includes(day) ? day.toLowerCase() : `on ${day}`
    const rider = b.servicemanName ?? 'Your rider'
    switch (b.stage) {
        case 'awaiting_approval':
            return { icon: BadgeCheck, eyebrow: 'Waiting for your approval', title: 'Your service is done', text: `${rider} has finished your ${b.serviceName}. See the before and after photos, then approve.`, cta: 'Review and approve' }
        case 'awaiting_payment':
            return { icon: Wallet, eyebrow: b.cashDisputed ? 'Cash not received' : 'One last step', title: 'Payment pending', text: `${b.cashDisputed ? 'The rider could not confirm your cash.' : 'Thanks for approving.'} Pay ${inr(b.amountDue ?? b.total)} online or in cash to close this service.`, cta: `Pay ${inr(b.amountDue ?? b.total)}` }
        case 'awaiting_cash':
            return { icon: Hourglass, eyebrow: 'Almost there', title: 'Confirming your cash payment', text: `${rider} needs to confirm ${inr(b.amountDue ?? b.total)}. This updates on its own.`, cta: 'View status' }
        case 'ongoing':
            return { icon: Droplets, eyebrow: 'Happening now', title: b.reworkCount ? 'We’re fixing it up' : 'Your wash is underway', text: `${rider} is working on your ${b.carLabel} right now.`, cta: 'Track service' }
        case 'assigned':
            return { icon: UserCheck, eyebrow: 'Rider assigned', title: `Service booked for ${day} at ${b.slotLabel}`, text: `${rider} will take care of your ${b.serviceName} ${when}.`, cta: 'View booking' }
        default:
            return { icon: CalendarCheck, eyebrow: 'Booking confirmed', title: `Service booked for ${day} at ${b.slotLabel}`, text: `Your ${b.serviceName} is scheduled ${when}. We’ll assign a rider shortly.`, cta: 'View booking' }
    }
}

export default function ServiceStatusCard({ bookings, today }) {
    const dispatch = useDispatch()
    const [b, ...others] = bookings
    const c = content(b, today)
    const step = STEP[b.stage]
    const done = b.stage === 'awaiting_approval'
    const ref = useGsap((g, el) => {
        rise(g, el)
        g.from(el.querySelectorAll('[data-bar]'), { scaleX: 0, transformOrigin: 'left', duration: 0.4, stagger: 0.1, ease: 'power2.out' })
    }, `${b.code}:${b.stage}`)
    const open = (code) => dispatch(openService(code))

    return (
        <div ref={ref} className={`glass-strong relative isolate min-w-0 overflow-hidden rounded-3xl p-5 sm:rounded-[2rem] sm:p-7 lg:p-9 ${done ? '!border-teal-brand/60' : ''}`}>
            <div className="pointer-events-none absolute -right-16 -top-16 -z-10 h-56 w-56 rounded-full bg-teal-brand/20 blur-3xl" />
            <div data-rise className="flex items-center gap-3">
                <span className={`relative grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${done ? 'bg-teal-brand text-black' : 'bg-teal-brand/15 text-teal-brand'}`}>
                    {(done || b.stage === 'ongoing') && <span className="absolute inset-0 animate-ping rounded-2xl border border-teal-brand/50" />}
                    <c.icon className="h-6 w-6" />
                </span>
                <span className="text-xs font-bold uppercase tracking-widest text-teal-brand">{c.eyebrow}</span>
            </div>
            <h2 data-rise className="mt-5 text-2xl font-extrabold leading-tight tracking-tight sm:text-4xl">{c.title}</h2>
            <p data-rise className="mt-2 max-w-lg text-sm text-ink/65 sm:text-base">{c.text}</p>
            <p data-rise className="mt-3 break-words text-sm text-ink/50">{b.carLabel} · {b.address} · {b.code}</p>

            <ol data-rise className="mt-6 grid grid-cols-5 gap-1.5" aria-label="Progress">
                {PROGRESS.map((label, i) => (
                    <li key={label} className="min-w-0">
                        <span className="block h-1.5 overflow-hidden rounded-full bg-white/10">
                            {i <= step && <span data-bar className="block h-full rounded-full bg-teal-brand" />}
                        </span>
                        <span className={`mt-1.5 block truncate text-[0.65rem] font-semibold sm:text-xs ${i === step ? 'text-teal-brand' : 'text-ink/45'}`}>{label}</span>
                    </li>
                ))}
            </ol>

            <div data-rise className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
                <PrimaryButton className="w-full px-8 sm:w-auto" onClick={() => open(b.code)}>
                    {c.cta} <ArrowRight className="h-5 w-5" />
                </PrimaryButton>
                <Link to="/my-bookings" className="inline-flex min-h-11 items-center justify-center px-3 text-sm font-semibold text-ink/70">All my bookings</Link>
            </div>

            {others.length > 0 && (
                <div data-rise className="mt-6 space-y-2 border-t border-white/10 pt-4">
                    <p className="text-xs font-bold uppercase tracking-widest text-ink/50">Also open</p>
                    {others.map((o) => (
                        <button key={o.code} type="button" onClick={() => open(o.code)} className="flex min-h-12 w-full items-center gap-3 rounded-xl bg-white/5 px-3 py-2 text-left">
                            <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-bold">{o.serviceName}</span>
                                <span className="block truncate text-xs text-ink/55">{dayLabel(o.date, today)}, {o.slotLabel}</span>
                            </span>
                            <span className={`shrink-0 rounded-full px-2.5 py-1 text-[0.65rem] font-bold uppercase ${STAGE_STYLE[o.stage]}`}>{STAGE_LABEL[o.stage]}</span>
                            <ChevronRight className="h-4 w-4 shrink-0 text-ink/40" />
                        </button>
                    ))}
                </div>
            )}
        </div>
    )
}