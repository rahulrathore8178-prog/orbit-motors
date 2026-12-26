// Everything on the rider's home screen. Money here is the rider's payout, never the customer's bill.
import { JOB_STATUS } from '../../../config/rider.js'
import { Job } from '../../../shared/models/Job.js'
import { addDays } from '../../../shared/utils/time.js'
import { istDate } from '../../../shared/utils/shifts.js'
import { compareQueue, serializeJob } from './jobService.js'

const OPEN = [JOB_STATUS.ASSIGNED, JOB_STATUS.IN_PROGRESS, JOB_STATUS.REWORK]
// done by the rider but not yet earned: waiting for approval, payment or cash confirmation
const UNSETTLED = [JOB_STATUS.AWAITING_APPROVAL, JOB_STATUS.AWAITING_PAYMENT, JOB_STATUS.CONFIRM_CASH]
const total = (list) => list.reduce((sum, j) => sum + j.payout, 0)

const bucket = (key, list) => ({ key, earnings: total(list), jobs: list.length })

export async function getDashboard(servicemanId) {
    const jobs = await Job.find({ serviceman: servicemanId, status: { $ne: JOB_STATUS.CANCELLED } })
    const today = istDate()
    const tomorrow = addDays(today, 1)

    // A job is earned once the customer approves it.
    const earned = jobs
        .filter((j) => j.status === JOB_STATUS.APPROVED)
        .map((j) => ({ payout: j.payout ?? 0, day: istDate(j.settledAt ?? j.customerDecision?.decidedAt ?? j.completedAt ?? j.updatedAt), type: j.vehicle?.vehicleType }))
    const since = (day) => earned.filter((j) => j.day >= day)

    const daily = Array.from({ length: 14 }, (_, i) => {
        const day = addDays(today, i - 13)
        return bucket(day, earned.filter((j) => j.day === day))
    })
    const monthly = Array.from({ length: 6 }, (_, i) => {
        const d = new Date(`${today.slice(0, 7)}-01T00:00:00Z`)
        d.setUTCMonth(d.getUTCMonth() - (5 - i))
        const month = d.toISOString().slice(0, 7)
        return bucket(month, earned.filter((j) => j.day.startsWith(month)))
    })

    const queue = jobs.filter((j) => OPEN.includes(j.status)).sort(compareQueue)
    const awaiting = jobs.filter((j) => UNSETTLED.includes(j.status)).map((j) => ({ payout: j.payout ?? 0 }))
    const onDay = (day) => queue.filter((j) => j.scheduledAt && istDate(j.scheduledAt) === day).length
    const isLarge = (j) => ['suv', 'muv', 'premium'].includes(String(j.type).toLowerCase())

    return {
        earnings: {
            today: total(since(today)),
            week: total(since(addDays(today, -6))),
            month: total(since(`${today.slice(0, 7)}-01`)),
            lifetime: total(earned),
            pending: total(awaiting),
            scheduled: total(queue.map((j) => ({ payout: j.payout ?? 0 }))),
        },
        counts: { completed: earned.length, upcoming: queue.length, today: onDay(today), tomorrow: onDay(tomorrow), awaiting: awaiting.length },
        split: {
            small: bucket('small', earned.filter((j) => !isLarge(j))),
            large: bucket('large', earned.filter(isLarge)),
        },
        series: { daily, monthly },
        cashToConfirm: jobs.filter((j) => j.status === JOB_STATUS.CONFIRM_CASH).map(serializeJob),
        nextJob: queue[0] ? serializeJob(queue[0]) : null,
    }
}