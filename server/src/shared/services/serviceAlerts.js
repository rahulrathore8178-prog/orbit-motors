import { Notification } from '../models/Notification.js'
import { Penalty } from '../models/Penalty.js'
import { Booking } from '../models/Booking.js'
import { Job } from '../models/Job.js'
import { stagePatch } from './stageServices.js'

const MIN = 60_000

export async function notify(data) {
    try { await Notification.create(data) }
    catch (err) { if (err.code !== 11000) console.error('[notify]', err.message) }
}

export const toAdmin = (key, title, message, code) =>
    notify({ role: 'admin', dedupeKey: `admin:${key}`, title, message, link: `/admin?booking=${code}` })

export const toRider = (job, riderId, key, title, message) =>
    notify({ role: 'rider', recipient: riderId, dedupeKey: `rider:${key}`, title, message, link: `/rider/jobs/${job._id}` })

/** Takes an unstarted job off its rider so the admin can assign another. */
export async function releaseJob(filter, actor, note) {
    const job = await Job.findOneAndUpdate({ ...filter, status: 'assigned' }, { status: 'cancelled' }, { returnDocument: 'after' })
    if (job?.bookingCode) {
        await Booking.updateOne({ code: job.bookingCode, stage: 'assigned' },
            stagePatch({ to: 'booked', actor, note, set: { servicemanName: null } }))
    }
    return job
}

export async function runServiceSweep(now = Date.now()) {
    const upcoming = await Job.find({ status: 'assigned', scheduledAt: { $gt: now, $lte: now + 60 * MIN } })
    for (const job of upcoming) {
        const key = `remind:${job.jobCode}:${job.serviceman}`
        const msg = `${job.serviceName} (${job.jobCode}) starts within an hour`
        await toRider(job, job.serviceman, key, 'Upcoming service', msg)
        await toAdmin(key, 'Upcoming service', msg, job.bookingCode)
    }

    // Only the last 24h, so old stale jobs aren't penalised on first deploy.
    const missed = await Job.find({
        status: 'assigned',
        scheduledAt: { $gt: now - 24 * 60 * MIN, $lt: now - 15 * MIN },
        assignedAt: { $not: { $gt: new Date(now - 60 * MIN) } },
    })
    for (const job of missed) {
        if (!(await releaseJob({ _id: job._id }, { type: 'system' }, 'Rider missed the service'))) continue
        await Penalty.updateOne({ serviceman: job.serviceman, jobCode: job.jobCode }, {}, { upsert: true })
        const key = `missed:${job.jobCode}:${job.serviceman}`
        await toRider(job, job.serviceman, key, 'Service missed', '₹100 will be deducted from your next service')
        await toAdmin(key, 'Service missed: assign another rider', job.jobCode, job.bookingCode)
    }
}