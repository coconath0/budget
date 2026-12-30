import { CATEGORY_IDS } from '../data/categories'
import type { AppState } from '../types'
import { isISODate } from './dates'

export const STORAGE_KEY = 'budget:state'
export const UNREADABLE_KEY = 'budget:unreadable'

type Check = (value: unknown) => boolean

const text: Check = (v) => typeof v === 'string'
const cents: Check = (v) => Number.isSafeInteger(v)
const positive: Check = (v) => Number.isSafeInteger(v) && (v as number) >= 0
const flag: Check = (v) => typeof v === 'boolean'
const oneOf =
  (...options: unknown[]): Check =>
  (v) =>
    options.includes(v)
const optional =
  (check: Check): Check =>
  (v) =>
    v === undefined || check(v)
const shape =
  (fields: Record<string, Check>): Check =>
  (v) =>
    typeof v === 'object' &&
    v !== null &&
    Object.entries(fields).every(([key, check]) => check((v as Record<string, unknown>)[key]))
const listOf =
  (check: Check): Check =>
  (v) =>
    Array.isArray(v) && v.every(check)

const category = oneOf(...CATEGORY_IDS)
const recurring: Record<string, Check> = {
  id: text,
  name: text,
  amount: positive,
  frequency: oneOf('weekly', 'biweekly', 'monthly', 'quarterly', 'yearly'),
  nextDate: isISODate,
  anchorDay: (v) => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 31,
  accountId: text,
}

const sections: Record<Exclude<keyof AppState, 'version'>, Check> = {
  accounts: listOf(
    shape({
      id: text,
      name: text,
      type: oneOf('checking', 'savings', 'investment', 'credit', 'loan'),
      balance: cents,
    }),
  ),
  transactions: listOf(
    shape({
      id: text,
      type: oneOf('expense', 'bill', 'income', 'transfer'),
      date: isISODate,
      description: text,
      amount: positive,
      accountId: text,
      category: optional(category),
      toAccountId: optional(text),
      sourceId: optional(text),
      dueDate: optional(isISODate),
    }),
  ),
  bills: listOf(shape({ ...recurring, autopay: flag, split: optional(flag) })),
  income: listOf(shape(recurring)),
  envelopes: shape(Object.fromEntries(CATEGORY_IDS.map((id) => [id, positive]))),
  goals: listOf(
    shape({
      id: text,
      name: text,
      kind: oneOf('goal', 'fund'),
      target: positive,
      openingSaved: cents,
      monthlyPlan: positive,
    }),
  ),
  contributions: listOf(shape({ id: text, goalId: text, date: isISODate, amount: positive })),
  carryovers: optional(
    (v) => typeof v === 'object' && v !== null && Object.values(v).every(positive),
  ),
  presets: listOf(shape({ id: text, label: text, amount: positive, category })),
  settings: shape({
    periodMode: oneOf('pay', 'month'),
    payAnchor: isISODate,
    payLength: oneOf(7, 14, 28),
  }),
}

/** Checks data from outside the app before it is allowed to replace the state. */
export function validateState(value: unknown): AppState {
  if (typeof value !== 'object' || value === null || (value as AppState).version !== 1) {
    throw new Error("This doesn't look like a budget backup.")
  }
  for (const [name, check] of Object.entries(sections)) {
    if (!check((value as Record<string, unknown>)[name])) {
      throw new Error(`This backup has missing or damaged data in "${name}".`)
    }
  }
  return value as AppState
}

export function serializeBackup(state: AppState): string {
  return JSON.stringify({ app: 'budget', exportedAt: new Date().toISOString(), state }, null, 2)
}

export function parseBackup(json: string): AppState {
  let data: unknown
  try {
    data = JSON.parse(json)
  } catch {
    throw new Error("This file isn't valid JSON.")
  }
  return validateState((data as { state?: unknown } | null)?.state)
}
