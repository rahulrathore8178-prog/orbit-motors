import { CarCategory } from '../models/CarCategory.js'
import { Service } from '../models/Service.js'
import { payoutFor } from '../utils/shifts.js'

export const priceOf = (service, category) => service.prices?.[String(category).toLowerCase()] ?? null

/** Runs at start-up, only touches records that don't have the new fields yet. */
export async function migratePricing() {
    for (const c of await CarCategory.find({ riderPayout: { $exists: false } }).lean()) {
        await CarCategory.updateOne({ _id: c._id }, { riderPayout: payoutFor(c.key) })
    }
    const categories = await CarCategory.find().lean()
    for (const s of await Service.find({ prices: { $exists: false } }).lean()) {
        // Existing services keep their current price for every category until admin changes it.
        await Service.updateOne({ _id: s._id }, { prices: Object.fromEntries(categories.map((c) => [c.key, s.price])) })
    }
}