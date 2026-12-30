import { Setting } from '../models/Setting.js'
import { nowInZone } from '../utils/time.js'

const view = (doc) => ({ sameDayEnabled: doc?.sameDayEnabled ?? false, leadMinutes: doc?.leadMinutes ?? 60 })

export const getBookingSettings = async () => view(await Setting.findOne({ key: 'booking' }).lean())

export const saveBookingSettings = async (patch) =>
    view(await Setting.findOneAndUpdate({ key: 'booking' }, { $set: patch }, { new: true, upsert: true, runValidators: true }).lean())

/** True when a customer can no longer book this slot: it has passed, is too close, or same-day is off. */
export function isSlotClosed(date, slotMinutes, { sameDayEnabled, leadMinutes }, now = new Date()) {
    const cur = nowInZone(now)
    if (date !== cur.date) return date < cur.date
    return !sameDayEnabled || slotMinutes <= cur.minutes || slotMinutes - cur.minutes < leadMinutes
}