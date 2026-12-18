import { PAYMENT_HOLD_MINUTES } from '../../config/index.js'
import { STATUS_TRANSITIONS } from '../models/Booking.js'
import { Job } from '../models/Job.js'
import { ASSIGNABLE_STAGES, CANCELLABLE_STAGES, PAYABLE_STAGES } from '../stages.js'

// ONE serializer for a service. Admin, customer (and anything else) get the same structure and the same
// field names; the audience only decides which private fields are left out. The frontends then choose what to show.
//
//   admin    -> everything, including rider contact, payment, who did each step
//   customer -> no rider phone/ID, no rider checklist, no internal notes or other people's names

const plain = (doc) => (doc?.toObject ? doc.toObject() : doc)

const photosOf = (job) =>
    (job?.photos ?? [])
        .filter((p) => !p.superseded)
        .map((p) => ({ phase: p.phase, side: p.side, url: p.url, capturedAt: p.capturedAt }))

export function buildBookingView(booking, jobDoc, audience) {
    const b = plain(booking)
    const job = plain(jobDoc)
    const stage = b.stage ?? 'booked'
    const isAdmin = audience === 'admin'
    const snapshot = b.serviceSnapshot ?? {}

    const history = (b.stageHistory ?? []).map((h) =>
        isAdmin
            ? { stage: h.stage, at: h.at, by: h.by, byName: h.byName ?? null, note: h.note ?? null }
            : // Customers only see their own words (e.g. a rework note), never admin or rider notes.
            { stage: h.stage, at: h.at, ...(h.by === 'customer' && h.note && { note: h.note }) },
    )

    const view = {
        code: b.code,
        stage,
        stageHistory: history,
        status: b.status,

        // what was promised
        serviceName: b.serviceName,
        duration: b.duration,
        includes: snapshot.includes ?? [],

        carLabel: b.carLabel,
        city: b.city,
        date: b.date,
        slotLabel: b.slotLabel,
        address: b.address,
        customerName: b.customerName,

        // price + payment
        price: b.price,
        fee: b.fee,
        total: b.total,
        walletAmount: b.walletAmount ?? 0,
        amountDue: Math.max(0, b.total - (b.walletAmount ?? 0)),
        promoCode: b.promoCode ?? null,
        paymentMethod: b.paymentMethod,
        paymentStatus: b.paymentStatus,
        paidAt: b.paidAt ?? null,
        paymentMode: b.paymentMode ?? (b.paymentStatus === 'paid' ? (b.paymentMethod === 'online' ? 'online' : 'cash') : null),
        paymentDetail: b.paymentDetail ?? null,
        cashDisputed: Boolean(b.cashDisputed),

        // the work
        servicemanName: b.servicemanName ?? null,
        photos: photosOf(job),
        startedAt: job?.startedAt ?? null,
        completedAt: job?.completedAt ?? null,
        riderNote: job?.servicemanNote ?? null,
        reworkCount: b.reworkCount ?? 0,
        canApprove: stage === 'awaiting_approval',

        createdAt: b.createdAt,
    }

    if (isAdmin) {
        return {
            ...view,
            phone: b.phone,
            jobCode: b.jobCode ?? null,
            razorpayOrderId: b.razorpayOrderId ?? null,
            razorpayPaymentId: b.razorpayPaymentId ?? null,
            riderInstructions: snapshot.riderInstructions ?? [],
            nextStatuses: STATUS_TRANSITIONS[b.status].filter((s) => s !== 'cancelled' || CANCELLABLE_STAGES.includes(stage)),
            canAssign: ASSIGNABLE_STAGES.includes(stage) && ['pending', 'confirmed'].includes(b.status),
            canForceComplete: ['awaiting_approval', ...PAYABLE_STAGES].includes(stage),
        }
    }

    return {
        ...view,
        // an online attempt exists, so it is worth asking Razorpay whether it went through
        paymentStarted: Boolean(b.razorpayOrderId) && b.paymentStatus === 'unpaid',
        payBy:
            b.paymentMethod === 'online' && b.paymentStatus === 'unpaid' && b.status === 'pending' && stage === 'booked'
                ? new Date(new Date(b.createdAt).getTime() + PAYMENT_HOLD_MINUTES * 60_000).toISOString()
                : null,
    }
}

/** Builds views for a list of bookings with one query for their jobs. */
export async function viewsFor(bookings, audience) {
    const jobs = bookings.length ? await Job.find({ bookingCode: { $in: bookings.map((b) => b.code) } }).lean() : []
    const byCode = new Map(jobs.map((j) => [j.bookingCode, j]))
    return bookings.map((b) => buildBookingView(b, byCode.get(b.code), audience))
}

export const viewOne = async (booking, audience) => (await viewsFor([booking], audience))[0]