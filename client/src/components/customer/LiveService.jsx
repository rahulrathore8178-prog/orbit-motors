import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useDispatch, useSelector } from 'react-redux'
import { BellRing, ChevronRight, X } from 'lucide-react'
import { api } from '../../api'
import { closeService, fetchBookings, openService, resetBookings, selectBookings, selectOpenBooking, upsertBooking } from '../../redux/slices/bookingsSlice'
import { useGsap } from '../../utils/motion'
import ServiceSheet from './ServiceSheet'

const POLL_MS = 12_000

// What deserves a pop-up when a booking changes while the customer is on the site.
function messageFor(before, b) {
    if (before.stage === b.stage) return null
    if (b.stage === 'awaiting_approval') return { title: 'Your wash is done!', text: 'See the photos and approve the service.' }
    if (b.stage === 'completed') return { title: 'Service complete', text: 'Your payment is confirmed. Thank you!' }
    if (b.stage === 'awaiting_payment' && b.cashDisputed) return { title: 'Payment still pending', text: 'The rider did not receive the cash.' }
    return null
}

function Toast({ toast, onOpen, onDismiss }) {
    const ref = useGsap((g, el) => g.from(el, { y: -40, autoAlpha: 0, duration: 0.5, ease: 'back.out(1.6)' }), toast.id)
    return createPortal(
        <div className="pointer-events-none fixed inset-x-0 top-0 z-[95] flex justify-center px-3 pt-[calc(0.75rem_+_env(safe-area-inset-top))]">
            <div ref={ref} role="status" className="pointer-events-auto flex w-full max-w-md items-center gap-2 rounded-2xl border border-teal-brand/40 bg-[#141414] p-2 shadow-2xl">
                <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 p-1 text-left">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-teal-brand text-black"><BellRing className="h-5 w-5" /></span>
                    <span className="min-w-0 flex-1">
                        <span className="block font-bold">{toast.title}</span>
                        <span className="block text-sm text-ink/60">{toast.text}</span>
                    </span>
                    <ChevronRight className="h-5 w-5 shrink-0 text-teal-brand" />
                </button>
                <button type="button" onClick={onDismiss} aria-label="Dismiss" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink/60">
                    <X className="h-4 w-4" />
                </button>
            </div>
        </div>,
        document.body,
    )
}

/** Mounted once for a signed-in customer: keeps bookings fresh, announces changes and hosts the service sheet. */
export default function LiveService() {
    const dispatch = useDispatch()
    const list = useSelector(selectBookings)
    const open = useSelector(selectOpenBooking)
    const [toast, setToast] = useState(null)
    const seen = useRef(new Map())
    const latest = useRef(list)
    latest.current = list

    useEffect(() => {
        dispatch(fetchBookings())
        const refresh = () => document.visibilityState === 'visible' && dispatch(fetchBookings())
        // Back from a UPI app, or reopened after closing mid-payment: ask Razorpay what happened.
        const resume = () => {
            if (document.visibilityState !== 'visible') return
            refresh()
            latest.current?.filter((b) => b.paymentStarted).forEach((b) =>
                api.syncPayment(b.code).then((fresh) => dispatch(upsertBooking(fresh))).catch(() => { }),
            )
        }
        const timer = setInterval(refresh, POLL_MS)
        document.addEventListener('visibilitychange', resume)
        window.addEventListener('pageshow', resume) // iOS restores pages from cache without reloading
        return () => {
            clearInterval(timer)
            document.removeEventListener('visibilitychange', resume)
            window.removeEventListener('pageshow', resume)
            dispatch(resetBookings())
        }
    }, [dispatch])

    const checkedOnLoad = useRef(false)
    useEffect(() => {
        if (!list) return
        if (!checkedOnLoad.current) {
            checkedOnLoad.current = true
            list.filter((b) => b.paymentStarted).forEach((b) =>
                api.syncPayment(b.code).then((fresh) => dispatch(upsertBooking(fresh))).catch(() => { }),
            )
        }
        for (const b of list) {
            const before = seen.current.get(b.code)
            const message = before && messageFor(before, b)
            if (message) {
                setToast({ ...message, code: b.code, id: `${b.code}:${b.stage}:${Date.now()}` })
                navigator.vibrate?.(120)
            }
            seen.current.set(b.code, b)
        }
    }, [list, dispatch])

    return (
        <>
            {toast && !open && (
                <Toast toast={toast} onDismiss={() => setToast(null)} onOpen={() => {
                    dispatch(openService(toast.code))
                    setToast(null)
                }} />
            )}
            {open && <ServiceSheet key={open.code} booking={open} onClose={() => dispatch(closeService())} />}
        </>
    )
}