// Company-level numbers for the admin Home tab.
//   revenue = what customers paid on completed services
//   profit  = revenue - rider payout - product cost (per completed job)
import { DEFAULT_PAYOUT, PRODUCT_COST_PER_JOB } from '../../config/rider.js'
import { Booking } from '../../shared/models/Booking.js'
import { Job } from '../../shared/models/Job.js'
import { addDays, nowInZone } from '../../shared/utils/time.js'

const bucket = (key) => ({ key, revenue: 0, profit: 0, jobs: 0 })

export async function getAnalytics() {
    const bookings = await Booking.find({ status: 'completed' }, 'code date total').lean()
    const jobs = await Job.find({ bookingCode: { $in: bookings.map((b) => b.code) } }, 'bookingCode payout').lean()
    const payout = new Map(jobs.map((j) => [j.bookingCode, j.payout]))

    const rows = bookings.map((b) => {
        const rider = payout.get(b.code) ?? DEFAULT_PAYOUT
        return { day: b.date, revenue: b.total, rider, profit: b.total - rider - PRODUCT_COST_PER_JOB }
    })

    const today = nowInZone().date
    const month = today.slice(0, 7)
    const add = (acc, r) => ({ revenue: acc.revenue + r.revenue, rider: acc.rider + r.rider, product: acc.product + PRODUCT_COST_PER_JOB, profit: acc.profit + r.profit, jobs: acc.jobs + 1 })
    const sum = (list) => list.reduce(add, { revenue: 0, rider: 0, product: 0, profit: 0, jobs: 0 })

    const fill = (keys, keyOf) => {
        const map = new Map(keys.map((k) => [k, bucket(k)]))
        for (const r of rows) {
            const b = map.get(keyOf(r.day))
            if (b) Object.assign(b, { revenue: b.revenue + r.revenue, profit: b.profit + r.profit, jobs: b.jobs + 1 })
        }
        return [...map.values()]
    }
    const days = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13))
    const months = Array.from({ length: 6 }, (_, i) => {
        const d = new Date(`${month}-01T00:00:00Z`)
        d.setUTCMonth(d.getUTCMonth() - (5 - i))
        return d.toISOString().slice(0, 7)
    })

    return {
        productCost: PRODUCT_COST_PER_JOB,
        totals: sum(rows),
        month: sum(rows.filter((r) => r.day.startsWith(month))),
        series: { daily: fill(days, (d) => d), monthly: fill(months, (d) => d.slice(0, 7)) },
    }
}