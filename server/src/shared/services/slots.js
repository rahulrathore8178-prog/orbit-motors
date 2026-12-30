// Single source of truth for slot timings, limits and pauses.
import { Slot, SlotRule } from '../models/Slot.js'
import { Booking, ACTIVE_STATUSES } from '../models/Booking.js'
import { HttpError } from '../utils/http.js'

const DEFAULT_CAPACITY = 1

// Slot ids used before slots moved to the database.
const LEGACY = [['s1', 540], ['s2', 630], ['s3', 720], ['s4', 870], ['s5', 960], ['s6', 1050], ['s7', 1140]]

const clock = (m) => {
    const h = Math.floor(m / 60) % 24
    const min = m % 60
    return `${h % 12 || 12}${min ? `:${String(min).padStart(2, '0')}` : ''}`
}
const half = (m) => (Math.floor(m / 60) % 24 < 12 ? 'AM' : 'PM')

export const slotLabel = (start, end) =>
    half(start) === half(end)
        ? `${clock(start)} – ${clock(end)} ${half(end)}`
        : `${clock(start)} ${half(start)} – ${clock(end)} ${half(end)}`

const keyOf = (start, end) => `t${start}-${end}`

/** First run only: 8 AM to 8 PM in one-hour slots. */
export async function seedSlotsIfEmpty() {
    if (await Slot.exists({})) return
    const hourly = Array.from({ length: 12 }, (_, i) => {
        const start = (8 + i) * 60
        return { key: keyOf(start, start + 60), start, end: start + 60 }
    })
    const legacy = LEGACY.map(([key, start]) => ({ key, start, end: start + 60, removed: true }))
    await Slot.insertMany([...hourly, ...legacy])
}

/** slot key -> start minutes, including removed slots, for bookings made earlier. */
export async function slotStartMap() {
    const all = await Slot.find({}, 'key start').lean()
    return new Map(all.map((s) => [s.key, s.start]))
}

/** Every active slot for a city, with its limit, pause state and (for a date) how many are booked. */
export async function getSlotTable(city, date = '') {
    const [slots, rules, bookings, starts] = await Promise.all([
        Slot.find({ removed: false }).sort({ start: 1 }).lean(),
        SlotRule.find({ city, date: { $in: ['', date] } }).lean(),
        date ? Booking.find({ city, date, status: { $in: ACTIVE_STATUSES } }, 'slotId duration').lean() : [],
        slotStartMap(),
    ])

    const works = bookings.map((b) => {
        const start = starts.get(b.slotId) ?? 0
        return { start, end: start + b.duration }
    })

    return slots.map((s) => {
        const own = rules.find((r) => r.slotKey === s.key && r.date === date)
        const rule = own ?? rules.find((r) => r.slotKey === s.key && r.date === '')
        return {
            key: s.key,
            start: s.start,
            end: s.end,
            label: slotLabel(s.start, s.end),
            capacity: rule?.capacity ?? DEFAULT_CAPACITY,
            paused: rule?.paused ?? false,
            booked: works.filter((w) => w.start < s.end && s.start < w.end).length,
            overridden: Boolean(date && own),
        }
    })
}

/**
 * null when a booking of `duration` minutes can start in this slot, otherwise the reason.
 * A long service also uses the slots it runs into. A limit of 0 stops bookings from
 * starting there, but an earlier service may still run into it (your travel gap).
 */
export function slotBlock(table, slot, duration) {
    const end = slot.start + duration
    for (const s of table) {
        if (s.start >= end || slot.start >= s.end) continue
        if (s.paused) return 'paused'
        const limit = s.key === slot.key ? s.capacity : Math.max(s.capacity, 1)
        if (s.booked >= limit) return 'full'
    }
    return null
}

export async function addSlot(start, end) {
    if (end <= start) throw new HttpError(400, 'End time must be after start time')
    const clash = await Slot.findOne({ removed: false, start: { $lt: end }, end: { $gt: start } }).lean()
    if (clash) throw new HttpError(409, `This overlaps the ${slotLabel(clash.start, clash.end)} slot`)
    await Slot.updateOne({ key: keyOf(start, end) }, { $set: { start, end, removed: false } }, { upsert: true })
}

export async function removeSlot(key) {
    const { matchedCount } = await Slot.updateOne({ key, removed: false }, { $set: { removed: true } })
    if (!matchedCount) throw new HttpError(404, 'Slot not found')
    await SlotRule.deleteMany({ slotKey: key })
}

/** Saves a limit and/or pause, keeping whatever the slot currently has for the other field. */
export async function saveSlotRule({ city, date, slotKey, capacity, paused }) {
    const current = (await getSlotTable(city, date)).find((s) => s.key === slotKey)
    if (!current) throw new HttpError(404, 'Slot not found')
    await SlotRule.updateOne(
        { city, date, slotKey },
        { $set: { capacity: capacity ?? current.capacity, paused: paused ?? current.paused } },
        { upsert: true },
    )
}

/** A date goes back to the daily default; the daily default goes back to 1 per slot. */
export const resetSlotRules = (city, date) => SlotRule.deleteMany({ city, date })

/** Copies what one city/date looks like onto other cities and/or dates. */
export async function copySlotRules({ city, date, toCities, toDates }) {
    const table = await getSlotTable(city, date)
    const cities = toCities.length ? toCities : [city]
    const dates = toDates.length ? toDates : [date]
    const ops = cities.flatMap((c) =>
        dates.flatMap((d) =>
            table.map((s) => ({
                updateOne: {
                    filter: { city: c, date: d, slotKey: s.key },
                    update: { $set: { capacity: s.capacity, paused: s.paused } },
                    upsert: true,
                },
            })),
        ),
    )
    if (ops.length) await SlotRule.bulkWrite(ops)
}