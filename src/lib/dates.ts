import type { Frequency, ISODate } from '../types'

const DAY = 86_400_000

// Date maths runs in UTC so daylight saving changes can't shift a day.
const toMs = (iso: ISODate) => Date.parse(`${iso}T00:00:00Z`)
const fromMs = (ms: number): ISODate => new Date(ms).toISOString().slice(0, 10)
const pad = (n: number) => String(n).padStart(2, '0')

export function todayISO(now = new Date()): ISODate {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function isISODate(value: unknown): value is ISODate {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(toMs(value)) &&
    fromMs(toMs(value)) === value
  )
}

export const addDays = (iso: ISODate, days: number) => fromMs(toMs(iso) + days * DAY)
export const diffDays = (from: ISODate, to: ISODate) => Math.round((toMs(to) - toMs(from)) / DAY)
export const dayOfMonth = (iso: ISODate) => Number(iso.slice(8, 10))
export const monthKey = (iso: ISODate) => iso.slice(0, 7)
export const monthStart = (iso: ISODate): ISODate => `${iso.slice(0, 7)}-01`

export function addMonths(iso: ISODate, months: number, anchorDay = dayOfMonth(iso)): ISODate {
  const total = Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7)) - 1 + months
  const year = Math.floor(total / 12)
  const month = total % 12
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  return `${year}-${pad(month + 1)}-${pad(Math.min(anchorDay, lastDay))}`
}

export const monthEnd = (iso: ISODate) => addDays(addMonths(monthStart(iso), 1), -1)

export function nextOccurrence(iso: ISODate, frequency: Frequency, anchorDay: number): ISODate {
  switch (frequency) {
    case 'weekly':
      return addDays(iso, 7)
    case 'biweekly':
      return addDays(iso, 14)
    case 'monthly':
      return addMonths(iso, 1, anchorDay)
    case 'quarterly':
      return addMonths(iso, 3, anchorDay)
    case 'yearly':
      return addMonths(iso, 12, anchorDay)
  }
}

const format = (iso: ISODate, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }).format(toMs(iso))

export const formatDay = (iso: ISODate) => format(iso, { month: 'short', day: 'numeric' })
export const formatDate = (iso: ISODate) =>
  format(iso, { month: 'short', day: 'numeric', year: 'numeric' })
export const formatMonth = (iso: ISODate) => format(iso, { month: 'long', year: 'numeric' })
export const formatMonthShort = (iso: ISODate) => format(iso, { month: 'short' })

export function relativeDay(iso: ISODate, today: ISODate): string {
  const days = diffDays(today, iso)
  if (days === 0) return 'today'
  if (days === 1) return 'tomorrow'
  if (days === -1) return '1 day overdue'
  return days > 0 ? `in ${days} days` : `${-days} days overdue`
}
