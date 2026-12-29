import type { Cents } from '../types'

const exact = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const whole = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

// "+ 0" turns -0 into 0 so it never prints as "-$0.00".
export const money = (cents: Cents) => exact.format(cents / 100 + 0)
export const moneyWhole = (cents: Cents) => whole.format(Math.round(cents / 100) + 0)

/** Reads "$1,234.5" as 123450. Returns null if it isn't a valid amount of zero or more. */
export function parseMoney(text: string): Cents | null {
  const clean = text.replace(/[$,\s]/g, '')
  if (!/^(\d+(\.\d{0,2})?|\.\d{1,2})$/.test(clean)) return null
  const cents = Math.round(Number(clean) * 100)
  return Number.isSafeInteger(cents) ? cents : null
}

export const toInput = (cents: Cents) => (cents / 100).toFixed(2)
