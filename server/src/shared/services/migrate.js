// Idempotent start-up fixes for data created before shifts and rider payouts existed.
import { DEFAULT_SHIFT_START, SERVICEMAN_STATUS } from '../../config/rider.js'
import { Booking } from '../models/Booking.js'
import { Job } from '../models/Job.js'
import { Serviceman } from '../models/Serviceman.js'
import { Brand } from '../models/brand.js'
import { BRANDS } from '../data/vehicles.js'
import { payoutFor } from '../utils/shifts.js'

async function categoriesByLabel() {
    const map = new Map(BRANDS.flatMap((b) => b.models).map((m) => [m.label, m.category]))
    for (const brand of await Brand.find().lean()) {
        for (const m of brand.models) map.set(`${brand.brandName} ${m.modelName}`, String(m.categoryId).toLowerCase())
    }
    return map
}

export async function migrateRiderData() {
    await Serviceman.collection.updateMany({ status: { $in: ['active', 'inactive'] } }, { $set: { status: SERVICEMAN_STATUS.AVAILABLE } })
    await Serviceman.collection.updateMany({ shiftStart: { $exists: false } }, { $set: { shiftStart: DEFAULT_SHIFT_START } })

    const jobs = await Job.find({ payout: { $exists: false } }, 'bookingCode vehicle').lean()
    if (!jobs.length) return
    const labels = await categoriesByLabel()
    for (const job of jobs) {
        const booking = job.bookingCode ? await Booking.findOne({ code: job.bookingCode }).lean() : null
        const category = booking?.carCategory ?? labels.get(booking?.carLabel ?? job.vehicle?.model) ?? job.vehicle?.vehicleType
        await Job.updateOne(
            { _id: job._id },
            { payout: payoutFor(category), 'vehicle.vehicleType': category, ...(booking && { durationMin: booking.duration }) },
        )
    }
}