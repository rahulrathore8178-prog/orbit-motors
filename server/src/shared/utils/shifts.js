// Rider shift + payout rules. Pure helpers shared by every portal.
import { PAYOUT_BY_CATEGORY, DEFAULT_PAYOUT, SHIFT_HOURS, DEFAULT_SHIFT_START } from '../../config/rider.js'
import { addDays, nowInZone } from './time.js'

const IST_OFFSET = '+05:30'

/** YYYY-MM-DD in IST for any Date. */
export const istDate = (date = new Date()) => nowInZone(new Date(date)).date

/** The instant of `minutes` past midnight (IST) on a YYYY-MM-DD date. */
export const istTime = (dateStr, minutes = 0) =>
    new Date(new Date(`${dateStr}T00:00:00${IST_OFFSET}`).getTime() + minutes * 60_000)

export const dayRange = (dateStr) => [istTime(dateStr), istTime(addDays(dateStr, 1))]

const hourLabel = (h) => `${h % 12 || 12} ${h < 12 || h === 24 ? 'AM' : 'PM'}`
export const shiftLabel = (start) => `${hourLabel(start)} – ${hourLabel(start + SHIFT_HOURS)}`

/** The shift that applies on a date: an approved change only takes over from its effective date. */
export function shiftFor(rider, date = istDate()) {
    if (rider.nextShift?.from && date >= rider.nextShift.from) return rider.nextShift.start
    return rider.shiftStart ?? DEFAULT_SHIFT_START
}

export const payoutFor = (category) => PAYOUT_BY_CATEGORY[String(category ?? '').toLowerCase()] ?? DEFAULT_PAYOUT