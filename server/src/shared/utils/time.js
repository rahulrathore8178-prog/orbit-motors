import { TIMEZONE, BOOKING_WINDOW_DAYS } from '../../config/index.js'

const parts = (date) =>
  Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  )

/** Current date (YYYY-MM-DD) and minutes since midnight in the business timezone. */
export function nowInZone(now = new Date()) {
  const p = parts(now)
  return { date: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) }
}

export function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export function isBookableDate(dateStr, now = new Date()) {
  const today = nowInZone(now).date
  return dateStr >= today && dateStr <= addDays(today, BOOKING_WINDOW_DAYS - 1)
}

export function isSlotInPast(dateStr, slotMinutes, now = new Date()) {
  const cur = nowInZone(now)
  return dateStr < cur.date || (dateStr === cur.date && slotMinutes <= cur.minutes)
}
