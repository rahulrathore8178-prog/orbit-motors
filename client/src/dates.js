const DAY_MS = 86_400_000
const parse = (d) => new Date(`${d}T00:00:00Z`)
const fmt = (d, opts) => new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', ...opts }).format(parse(d))

export const addDays = (d, n) => new Date(parse(d).getTime() + n * DAY_MS).toISOString().slice(0, 10)

export const dateRange = (start, count) => Array.from({ length: count }, (_, i) => addDays(start, i))

export function dayLabel(date, today) {
  const diff = Math.round((parse(date) - parse(today)) / DAY_MS)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Tomorrow'
  return fmt(date, { weekday: 'short', day: 'numeric', month: 'short' })
}

export const weekday = (date) => fmt(date, { weekday: 'short' })
export const dayOfMonth = (date) => fmt(date, { day: 'numeric' })
