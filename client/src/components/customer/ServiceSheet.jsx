import { useState, useEffect, useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { reducedMotion, rise, useGsap } from '../../utils/motion'
import { useDispatch } from 'react-redux'
import { Banknote, Check, ChevronRight, CreditCard, Hourglass, LoaderCircle } from 'lucide-react'
import { api, mediaUrl } from '../../api'
import { useCatalog } from '../../catalog'
import { dayLabel } from '../../dates'
import { PaymentCancelled, payForBooking } from '../../payments'
import { paidLine } from '../../components/paymentMode'
import { upsertBooking } from '../../redux/slices/bookingsSlice'
import Sheet from '../Sheet'
import ServiceDetails from '../ServiceDetails'
import { GhostButton, PrimaryButton, inr } from '../ui'
import { PromoBox, WalletToggle } from './PayExtras'

const STEPS = ['Approve', 'Pay', 'Confirm']
const STEP_OF = { awaiting_approval: 0, awaiting_payment: 1, awaiting_cash: 2, completed: 3 }
const SIDES = ['front', 'back', 'left', 'right']

const TITLE = {
    booked: 'Your booking',
    assigned: 'Your booking',
    ongoing: 'Wash in progress',
    awaiting_approval: 'Review your wash',
    awaiting_payment: 'Choose how to pay',
    awaiting_cash: 'Confirming payment',
    completed: 'All done',
    cancelled: 'Cancelled booking',
}

function Steps({ current }) {
    return (
        <ol className="flex items-center">
            {STEPS.map((label, i) => (
                <li key={label} className="flex flex-1 items-center last:flex-none">
                    <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ${i < current ? 'bg-emerald-400 text-black' : i === current ? 'bg-teal-brand text-black' : 'bg-white/10 text-ink/50'}`}>
                        {i < current ? <Check className="h-4 w-4" strokeWidth={3} /> : i + 1}
                    </span>
                    <span className={`ml-2 text-xs font-semibold sm:text-sm ${i === current ? '' : 'text-ink/50'}`}>{label}</span>
                    {i < STEPS.length - 1 && <span className={`mx-2 h-0.5 flex-1 rounded sm:mx-3 ${i < current ? 'bg-emerald-400' : 'bg-white/10'}`} />}
                </li>
            ))}
        </ol>
    )
}

function BeforeAfter({ photos }) {
    const [zoom, setZoom] = useState(null)
    const find = (phase, side) => photos.find((p) => p.phase === phase && p.side === side)
    const rows = SIDES.filter((s) => find('before', s) || find('after', s))
    if (!rows.length) return null

    const Shot = ({ photo, label }) => (
        <button type="button" disabled={!photo} onClick={() => setZoom(photo)} className="relative block aspect-4/3 w-full overflow-hidden rounded-xl bg-white/5">
            {photo && <img src={mediaUrl(photo.url)} alt={`${label} ${photo.side}`} loading="lazy" className="h-full w-full object-cover" />}
            <span className={`absolute left-1.5 top-1.5 rounded-full px-2 py-0.5 text-[0.65rem] font-bold uppercase ${label === 'After' ? 'bg-teal-brand text-black' : 'bg-black/70 text-white'}`}>{label}</span>
        </button>
    )

    return (
        <div data-rise>
            <p className="mb-2 text-sm font-bold">Before and after</p>
            <div className="space-y-3">
                {rows.map((side) => (
                    <div key={side}>
                        <p className="mb-1 text-xs font-semibold capitalize text-ink/50">{side}</p>
                        <div className="grid grid-cols-2 gap-2">
                            <Shot photo={find('before', side)} label="Before" />
                            <Shot photo={find('after', side)} label="After" />
                        </div>
                    </div>
                ))}
            </div>
            {zoom && (
                <button type="button" onClick={() => setZoom(null)} aria-label="Close photo" className="fixed inset-0 z-10 grid place-items-center bg-black/95 p-4">
                    <img src={mediaUrl(zoom.url)} alt={`${zoom.phase} ${zoom.side}`} className="max-h-full max-w-full rounded-xl object-contain" />
                </button>
            )}
        </div>
    )
}

function Amount({ value }) {
    const ref = useRef(null)
    const shown = useRef(value)

    useLayoutEffect(() => {
        const el = ref.current
        const paint = (n) => {
            shown.current = n
            el.textContent = inr(n)
        }
        if (reducedMotion()) return paint(value)
        const state = { n: shown.current }
        paint(state.n)
        const tween = gsap.to(state, { n: value, duration: 0.45, ease: 'power2.out', onUpdate: () => paint(state.n) })
        return () => tween.kill()
    }, [value])

    return <p ref={ref} aria-live="polite" className="text-4xl font-extrabold tabular-nums text-teal-brand" />
}

function Summary({ b, today }) {
    return (
        <div data-rise className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <p className="font-bold">{b.serviceName}</p>
                    <p className="text-sm text-ink/60">{b.carLabel}</p>
                </div>
                <p className="shrink-0 text-lg font-extrabold text-teal-brand">{inr(b.total)}</p>
            </div>
            <p className="mt-2 break-words text-sm text-ink/60">
                {dayLabel(b.date, today)}, {b.slotLabel} · {b.address}
            </p>
            {b.servicemanName && <p className="mt-1 text-sm text-ink/60">Rider: <span className="font-semibold text-ink">{b.servicemanName}</span></p>}
            <p className="mt-1 font-mono text-xs tracking-wider text-ink/40">{b.code}</p>
        </div>
    )
}

function Option({ icon: I, title, sub, selected, onClick, disabled }) {
    return (
        <button type="button" data-rise onClick={onClick} disabled={disabled} aria-pressed={selected}
            className={`flex w-full items-center gap-4 rounded-2xl border p-4 text-left transition active:scale-[0.99] disabled:opacity-40 ${selected ? 'border-teal-brand bg-teal-brand/10' : 'border-white/10 bg-white/5'}`}>
            <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl ${selected ? 'bg-teal-brand text-black' : 'bg-white/10 text-teal-brand'}`}><I className="h-6 w-6" /></span>
            <span className="min-w-0 flex-1">
                <span className="block font-bold">{title}</span>
                <span className="block text-sm text-ink/60">{sub}</span>
            </span>
            {selected ? <Check className="h-5 w-5 shrink-0 text-teal-brand" /> : <ChevronRight className="h-5 w-5 shrink-0 text-ink/40" />}
        </button>
    )
}

export default function ServiceSheet({ booking: b, onClose }) {
    const dispatch = useDispatch()
    const { today, onlinePayments } = useCatalog()
    const [busy, setBusy] = useState('')
    const [error, setError] = useState('')
    const [rework, setRework] = useState(false)
    const [note, setNote] = useState('')
    const [method, setMethod] = useState(onlinePayments ? 'online' : 'cash')
    const [wallet, setWallet] = useState(null)
    const [useWallet, setUseWallet] = useState(true)
    const paying = b.stage === 'awaiting_payment'
    useEffect(() => {
        if (paying) api.getWallet().then(setWallet, () => { }) // without it, paying still works as before
    }, [paying, b.walletAmount])
    const available = (wallet?.balance ?? 0) + (b.walletAmount ?? 0)
    const applied = useWallet ? Math.min(available, b.total) : 0
    const due = b.total - applied
    const body = useGsap((g, el) => {
        rise(g, el)
        const tick = el.querySelector('[data-pop]')
        if (tick) g.from(tick, { scale: 0, rotate: -45, duration: 0.6, ease: 'back.out(2)' })
    }, b.stage)

    const step = STEP_OF[b.stage]
    const rider = b.servicemanName ?? 'your rider'

    const run = (name, call) => async () => {
        setBusy(name)
        setError('')
        try {
            dispatch(upsertBooking(await call()))
            setRework(false)
        } catch (e) {
            if (e instanceof PaymentCancelled) setError('Payment was not completed. Nothing was charged; you can try again or pay in cash.')
            else setError(e.message)
            // the booking may have moved on (paid elsewhere, rider answered): show the truth
            api.syncPayment(b.code).then((fresh) => dispatch(upsertBooking(fresh))).catch(() => { })
        } finally {
            setBusy('')
        }
    }

    const spin = <LoaderCircle className="h-5 w-5 animate-spin" />
    let footer = null

    if (b.stage === 'awaiting_approval') {
        footer = rework ? (
            <div className="flex gap-3">
                <GhostButton className="!px-5" onClick={() => setRework(false)} disabled={!!busy}>Back</GhostButton>
                <PrimaryButton className="flex-1" disabled={!!busy || note.trim().length < 3} onClick={run('rework', () => api.requestRework(b.code, note.trim()))}>
                    {busy ? spin : 'Send to rider'}
                </PrimaryButton>
            </div>
        ) : (
            <div className="space-y-2">
                <PrimaryButton className="w-full" disabled={!!busy} onClick={run('approve', () => api.approveBooking(b.code))}>
                    {busy ? spin : <>Approve service <Check className="h-5 w-5" /></>}
                </PrimaryButton>
                <button type="button" disabled={!!busy} onClick={() => setRework(true)} className="min-h-11 w-full text-sm font-semibold text-ink/70">
                    Something’s not right? Request a rework
                </button>
            </div>
        )
    } else if (b.stage === 'awaiting_payment') {
        footer = (
            <PrimaryButton className="w-full" disabled={!!busy}
                onClick={run('pay', () => (due > 0 && method === 'online' ? payForBooking(b.code, applied > 0) : api.payCash(b.code, applied > 0)))}>
                {busy ? spin : due === 0 ? `Pay ${inr(applied)} from Orbit wallet` : method === 'online' ? `Pay ${inr(due)} securely` : `I’m paying ${inr(due)} in cash`}
            </PrimaryButton>
        )
    } else if (b.stage === 'awaiting_cash') {
        footer = onlinePayments && (
            <GhostButton className="w-full" disabled={!!busy} onClick={run('pay', () => payForBooking(b.code, b.walletAmount > 0))}>
                {busy ? spin : 'Pay online instead'}
            </GhostButton>
        )
    } else if (b.stage === 'completed') {
        footer = <PrimaryButton className="w-full" onClick={onClose}>Done</PrimaryButton>
    }

    return (
        <Sheet eyebrow={step != null && step < 3 ? `Step ${step + 1} of 3` : b.code} title={TITLE[b.stage] ?? 'Your booking'} onClose={onClose} footer={footer}>
            <div ref={body} className="space-y-5">
                {step != null && <Steps current={step} />}

                {b.stage === 'awaiting_approval' && (
                    <>
                        <div data-rise>
                            <h3 className="text-2xl font-extrabold">Your service is done</h3>
                            <p className="mt-1 text-sm text-ink/65">{rider} has finished. Take a look at the photos and approve when you’re happy.</p>
                        </div>
                        {rework && (
                            <label className="block">
                                <span className="mb-1.5 block text-sm font-semibold">What needs to be fixed?</span>
                                <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} rows={3} autoFocus
                                    className="w-full rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-base outline-none focus:border-teal-brand/60" />
                            </label>
                        )}
                        <BeforeAfter photos={b.photos} />
                        {b.riderNote && <p data-rise className="rounded-xl bg-white/5 px-4 py-3 text-sm text-ink/70"><b className="text-ink">Rider’s note:</b> {b.riderNote}</p>}
                        <Summary b={b} today={today} />
                    </>
                )}

                {b.stage === 'awaiting_payment' && (
                    <>
                        {b.cashDisputed && (
                            <p data-rise role="alert" className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
                                {rider} couldn’t confirm a cash payment. Please pay again, in cash or online.
                            </p>
                        )}
                        <div data-rise className="text-center">
                            <p className="text-sm text-ink/60">Amount to pay</p>
                            <Amount value={due} />
                            <p className="mt-1 text-xs text-ink/45">Wash {inr(b.price)} + doorstep fee {inr(b.fee)}{applied > 0 && ` − wallet ${inr(applied)}`}</p>
                        </div>
                        {available > 0 && <WalletToggle available={available} applied={applied} checked={useWallet} disabled={!!busy} onChange={setUseWallet} />}

                        {due > 0 && <div className="space-y-3">
                            <Option icon={CreditCard} title="Pay online" sub={onlinePayments ? 'UPI, cards, netbanking · confirmed instantly' : 'Not available right now'}
                                selected={method === 'online'} disabled={!onlinePayments || !!busy} onClick={() => setMethod('online')} />
                            <Option icon={Banknote} title="Pay in cash" sub={`Hand it to ${rider}, who then confirms it`}
                                selected={method === 'cash'} disabled={!!busy} onClick={() => setMethod('cash')} />
                        </div>}
                        <Summary b={b} today={today} />
                        {(b.promoCode || wallet?.firstWash) && <PromoBox booking={b} onUpdate={(fresh) => dispatch(upsertBooking(fresh))} />}
                    </>
                )}

                {b.stage === 'awaiting_cash' && (
                    <>
                        <div data-rise className="py-4 text-center">
                            <span className="relative mx-auto grid h-20 w-20 place-items-center rounded-full bg-teal-brand/15 text-teal-brand">
                                <span className="absolute inset-0 animate-ping rounded-full border border-teal-brand/40" />
                                <Hourglass className="h-9 w-9" />
                            </span>
                            <h3 className="mt-5 text-2xl font-extrabold">Waiting for {rider}</h3>
                            <p className="mx-auto mt-2 max-w-sm text-sm text-ink/65">
                                Give <b className="text-ink">{inr(b.amountDue ?? b.total)}</b> in cash.{b.walletAmount > 0 && ` ${inr(b.walletAmount)} is coming from your Orbit wallet.`} Your service closes as soon as the rider confirms they received it. This screen updates on its own.
                            </p>
                        </div>
                        <Summary b={b} today={today} />
                    </>
                )}

                {b.stage === 'completed' && (
                    <>
                        <div data-rise className="py-3 text-center">
                            <span data-pop className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-emerald-400 text-black shadow-[0_0_40px_rgba(52,211,153,0.45)]">
                                <Check className="h-10 w-10" strokeWidth={3} />
                            </span>
                            <h3 className="mt-5 text-2xl font-extrabold">{b.paymentMode === 'cash' ? 'Cash confirmed' : 'Payment received'}</h3>
                            <p className="mt-1 text-sm text-ink/65">Your service is complete. Enjoy the shine!</p>
                            {b.paymentStatus === 'paid' && (
                                <p data-rise className="mx-auto mt-3 w-fit rounded-full border border-emerald-400/30 bg-emerald-400/10 px-4 py-1.5 text-sm font-semibold text-emerald-300">
                                    {paidLine(b)} · {inr(b.total)}
                                </p>
                            )}
                        </div>
                        <Summary b={b} today={today} />
                        <BeforeAfter photos={b.photos} />
                    </>
                )}

                {step == null && (
                    <>
                        <Summary b={b} today={today} />
                        <div data-rise><ServiceDetails b={b} audience="customer" /></div>
                    </>
                )}

                {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</p>}
            </div>
        </Sheet>
    )
}