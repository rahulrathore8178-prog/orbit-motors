import { Booking } from '../models/Booking.js'
import { Job } from '../models/Job.js'
import { HttpError } from '../utils/http.js'
import { BOOKING_STATUS_FOR, JOB_STATUS_FOR, STAGE_TRANSITIONS, stagesThatCanMoveTo } from '../stages.js'

/** Mongo update that moves a booking to `to` and appends the timeline entry. Used by every stage change. */
export const stagePatch = ({ to, actor, note, set = {}, inc }) => ({
    $set: { stage: to, ...(BOOKING_STATUS_FOR[to] && { status: BOOKING_STATUS_FOR[to] }), ...set },
    $push: { stageHistory: { stage: to, at: new Date(), by: actor.type, byName: actor.name, ...(note && { note }) } },
    ...(inc && { $inc: inc }),
})

/**
 * THE way a service changes stage. Atomic on the booking: it only moves if it is currently in an allowed
 * stage (`from`, default = every stage that may lead to `to`), so two people acting at once can't both win.
 * Also keeps the rider's Job in step. `where` adds extra match conditions (e.g. { user } for ownership).
 */
export async function advanceStage({ bookingCode, to, from, actor, note, set, inc, where = {}, jobStatus, jobSet = {} }) {
    const allowed = (from ?? stagesThatCanMoveTo(to)).filter((s) => STAGE_TRANSITIONS[s].includes(to))
    let booking = await Booking.findOneAndUpdate(
        { code: bookingCode, ...where, stage: { $in: allowed } },
        stagePatch({ to, actor, note, set, inc }),
        { returnDocument: 'after' },
    )
    if (!booking) {
        const current = await Booking.findOne({ code: bookingCode, ...where }, 'stage').lean()
        if (!current) throw new HttpError(404, 'Booking not found')
        throw new HttpError(409, `This service is "${current.stage}", so it can't move to "${to}" right now`)
    }

    // Cash/UPI collected at the doorstep counts as paid once the customer has approved the work.
    if (to === 'completed') {
        booking =
            (await Booking.findOneAndUpdate(
                { _id: booking._id, paymentMethod: 'on_service', paymentStatus: 'unpaid' },
                { paymentStatus: 'paid' },
                { returnDocument: 'after' },
            )) ?? booking
    }

    // The job is created by dispatch (assign) and withdrawn by cancelJob, so only the working stages touch it here.
    const status = jobStatus ?? JOB_STATUS_FOR[to]
    const job = status
        ? await Job.findOneAndUpdate({ bookingCode }, { $set: { status, ...jobSet } }, { returnDocument: 'after' })
        : null
    console.log(`[stage] ${bookingCode} -> ${to} by ${actor.type}${actor.name ? ` (${actor.name})` : ''}`)
    return { booking, job }
}

/** Rider side: moves the job's booking when there is one; seed jobs without a booking just update the job. */
export async function advanceJob(job, opts) {
    if (job.bookingCode) return (await advanceStage({ bookingCode: job.bookingCode, ...opts })).job
    return Job.findByIdAndUpdate(
        job._id,
        { $set: { status: opts.jobStatus ?? JOB_STATUS_FOR[opts.to], ...opts.jobSet } },
        { returnDocument: 'after' },
    )
}

/** One-off, idempotent: gives bookings made before stages existed a sensible stage. */
export async function backfillStages() {
    const res = await Booking.updateMany({ stage: { $exists: false } }, [
        {
            $set: {
                stage: {
                    $switch: {
                        branches: [
                            { case: { $eq: ['$status', 'cancelled'] }, then: 'cancelled' },
                            { case: { $eq: ['$status', 'completed'] }, then: 'completed' },
                            { case: { $eq: ['$jobStatus', 'awaitingApproval'] }, then: 'awaiting_approval' },
                            { case: { $in: ['$jobStatus', ['inProgress', 'rework']] }, then: 'ongoing' },
                            { case: { $gt: [{ $ifNull: ['$jobCode', null] }, null] }, then: 'assigned' },
                        ],
                        default: 'booked',
                    },
                },
                stageHistory: [],
            },
        },
    ], { updatePipeline: true })
    if (res.modifiedCount) console.log(`[stage] backfilled ${res.modifiedCount} older booking(s)`)
}