// Who can take which slot. Used by customer slot booking and by admin rider assignment.
import { slotStartMap } from './slots.js'
import { JOB_STATUS, LEAVE_STATUS, SHIFT_HOURS } from '../../config/rider.js'
import { Booking, ACTIVE_STATUSES } from '../models/Booking.js'
import { Job } from '../models/Job.js'
import { Leave } from '../models/Leave.js'
import { Serviceman } from '../models/Serviceman.js'
import { dayRange, istTime, shiftFor } from '../utils/shifts.js'

export const slotMinutes = (slotId) => SLOTS.find((s) => s.id === slotId)?.minutes ?? 0
const overlaps = (a, b) => a.start < b.end && b.start < a.end
const FALLBACK_DURATION = 60

/** Everything needed to judge one city on one date. `ignoreCode` leaves one booking out (reassignment). */
export async function loadDay(city, date, { ignoreCode } = {}) {
    const [from, to] = dayRange(date)
    // Riders registered before cities were collected can serve anywhere.
    const riders = await Serviceman.find({ isSuspended: { $ne: true }, city: { $in: [city, null, ''] } }).sort({ name: 1 })
    const ids = riders.map((r) => r._id)
    const [slotStarts, leaves, jobs, bookings] = await Promise.all([
        slotStartMap(),
        Leave.find({
            serviceman: { $in: ids },
            status: { $in: [LEAVE_STATUS.SCHEDULED, LEAVE_STATUS.ONGOING] },
            startDate: { $lt: to },
            endDate: { $gt: from },
        }).lean(),
        Job.find({ serviceman: { $in: ids }, scheduledAt: { $gte: from, $lt: to }, status: { $ne: JOB_STATUS.CANCELLED } }).lean(),
        Booking.find({ city, date, status: { $in: ACTIVE_STATUSES } }, 'code slotId duration').lean(),
    ])

    const busy = new Map(riders.map((r) => [String(r._id), []]))
    for (const job of jobs) {
        if (ignoreCode && job.bookingCode === ignoreCode) continue
        const start = (job.scheduledAt - from) / 60_000
        busy.get(String(job.serviceman))?.push({ start, end: start + (job.durationMin ?? FALLBACK_DURATION) })
    }
    const taken = new Set(jobs.map((j) => j.bookingCode))
    const unassigned = bookings
        .filter((b) => !taken.has(b.code) && b.code !== ignoreCode)
        .map((b) => {
            const start = slotStarts.get(b.slotId) ?? 0
            return { start, end: start + b.duration }
        })

    return { date, riders, leaves, busy, unassigned, slotStarts }
}

/** null when the rider can take the work, otherwise a short reason. */
export function blockReason(day, rider, work, busy = day.busy) {
    const shift = shiftFor(rider, day.date) * 60
    if (work.start < shift || work.end > shift + SHIFT_HOURS * 60) return 'Off shift'
    const window = { start: istTime(day.date, work.start), end: istTime(day.date, work.end) }
    const onLeave = day.leaves.some(
        (l) => String(l.serviceman) === String(rider._id) && overlaps(window, { start: l.startDate, end: l.endDate }),
    )
    if (onLeave) return 'On leave'
    if (busy.get(String(rider._id))?.some((b) => overlaps(work, b))) return 'Busy at this time'
    return null
}

// Bookings still waiting for the admin to assign them also hold a rider each.
function placeable(day, works) {
    const busy = new Map([...day.busy].map(([id, list]) => [id, [...list]]))
    let placed = 0
    for (const work of [...works].sort((a, b) => a.start - b.start || a.end - b.end)) {
        const rider = day.riders
            .filter((r) => !blockReason(day, r, work, busy))
            .sort((a, b) => shiftFor(a, day.date) - shiftFor(b, day.date))[0] // keep late-shift riders free for late slots
        if (!rider) continue
        busy.get(String(rider._id)).push(work)
        placed += 1
    }
    return placed
}

export function hasCapacity(day, start, duration) {
    const work = { start, end: start + duration }
    return placeable(day, [...day.unassigned, work]) > placeable(day, day.unassigned)
}