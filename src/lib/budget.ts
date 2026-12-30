import { CATEGORY_IDS } from '../data/categories'
import type {
  Account,
  AppState,
  Bill,
  CategoryId,
  Cents,
  Frequency,
  Goal,
  ISODate,
  PeriodMode,
  Recurring,
  Settings,
  Transaction,
} from '../types'
import {
  addDays,
  addMonths,
  dayOfMonth,
  diffDays,
  formatDay,
  formatMonth,
  monthEnd,
  monthKey,
  monthStart,
  nextOccurrence,
} from './dates'

export interface Period {
  mode: PeriodMode
  start: ISODate
  end: ISODate
  days: number
  label: string
  when: 'past' | 'current' | 'future'
}

/** offset 0 is the period containing today, -1 the one before it, and so on. */
export function getPeriod(settings: Settings, today: ISODate, offset: number): Period {
  let start: ISODate
  let end: ISODate
  if (settings.periodMode === 'month') {
    start = addMonths(monthStart(today), offset)
    end = monthEnd(start)
  } else {
    const index = Math.floor(diffDays(settings.payAnchor, today) / settings.payLength) + offset
    start = addDays(settings.payAnchor, index * settings.payLength)
    end = addDays(start, settings.payLength - 1)
  }
  return {
    mode: settings.periodMode,
    start,
    end,
    days: diffDays(start, end) + 1,
    label:
      settings.periodMode === 'month'
        ? formatMonth(start)
        : `${formatDay(start)} – ${formatDay(end)}`,
    when: end < today ? 'past' : start > today ? 'future' : 'current',
  }
}

export const inPeriod = (date: ISODate, period: Period) =>
  date >= period.start && date <= period.end

/** A monthly amount scaled to the period: a 14-day pay period gets 12/26 of it. */
export function perPeriod(monthly: Cents, period: Period): Cents {
  return period.mode === 'month' ? monthly : Math.round((monthly * 12 * period.days) / 364)
}

/**
 * Unpaid due dates that fall in a period. Anything overdue belongs to the
 * current period, because that is when it still has to be paid.
 */
export function dueDates(item: Recurring, period: Period): ISODate[] {
  if (period.when === 'past') return []
  const dates: ISODate[] = []
  let date = item.nextDate
  while (date <= period.end) {
    if (date >= period.start || period.when === 'current') dates.push(date)
    date = nextOccurrence(date, item.frequency, item.anchorDay)
  }
  return dates
}

const sum = <T>(items: T[], value: (item: T) => number) =>
  items.reduce((total, item) => total + value(item), 0)

/** How many paychecks a bill can be split across, by days in the pay period. */
const PAYCHECKS: Record<Frequency, Record<Settings['payLength'], number>> = {
  weekly: { 7: 1, 14: 1, 28: 1 },
  biweekly: { 7: 2, 14: 1, 28: 1 },
  monthly: { 7: 4, 14: 2, 28: 1 },
  quarterly: { 7: 13, 14: 6, 28: 3 },
  yearly: { 7: 52, 14: 26, 28: 13 },
}

export const paychecksPerBill = (bill: Bill, settings: Settings) =>
  PAYCHECKS[bill.frequency][settings.payLength]

/** What each paycheck puts towards a split bill. Rounds up so the parts cover it. */
export const splitShare = (bill: Bill, settings: Settings): Cents =>
  Math.ceil(bill.amount / paychecksPerBill(bill, settings))

const isSplit = (bill: Bill, state: AppState, period: Period) =>
  period.mode === 'pay' && !!bill.split && paychecksPerBill(bill, state.settings) > 1

export const carryoverKey = (period: Period) => `${period.start}_${period.end}`

/** What was in checking before the period began, by undoing everything since. */
function checkingAtStart(state: AppState, period: Period): Cents {
  const checking = state.accounts.filter((a) => a.type === 'checking')
  const ids = new Set(checking.map((a) => a.id))
  const change = (t: Transaction) =>
    (ids.has(t.accountId) ? (t.type === 'income' ? t.amount : -t.amount) : 0) +
    (t.type === 'transfer' && ids.has(t.toAccountId ?? '') ? t.amount : 0)
  return (
    sum(checking, (a) => a.balance) -
    sum(
      state.transactions.filter((t) => t.date >= period.start),
      change,
    )
  )
}

/** The part of a split bill that earlier paychecks should already have put aside. */
function heldBefore(state: AppState, bill: Bill, period: Period): Cents {
  const paidDates = state.transactions
    .filter((t) => t.sourceId === bill.id && t.dueDate && inPeriod(t.date, period))
    .map((t) => t.dueDate!)
  const due = [...paidDates, bill.nextDate].sort()[0]
  const periodsToGo =
    due <= period.end ? 1 : Math.floor(diffDays(period.start, due) / period.days) + 1
  return Math.max(0, bill.amount - splitShare(bill, state.settings) * periodsToGo)
}

/**
 * Money left over from before the period. Unless it was set by hand, this is
 * the opening checking balance less what is already held for split bills.
 */
export function carryover(state: AppState, period: Period) {
  const held = sum(
    state.bills.filter((b) => isSplit(b, state, period)),
    (b) => heldBefore(state, b, period),
  )
  const automatic =
    period.when === 'current' ? Math.max(0, checkingAtStart(state, period) - held) : 0
  const byHand = state.carryovers?.[carryoverKey(period)]
  return { amount: byHand ?? automatic, automatic, held, isSet: byHand !== undefined }
}

export function goalSaved(state: AppState, goal: Goal): Cents {
  return (
    goal.openingSaved +
    sum(
      state.contributions.filter((c) => c.goalId === goal.id),
      (c) => c.amount,
    )
  )
}

export function goalForPeriod(state: AppState, goal: Goal, period: Period) {
  const contributed = sum(
    state.contributions.filter((c) => c.goalId === goal.id && inPeriod(c.date, period)),
    (c) => c.amount,
  )
  if (period.when === 'past') return { contributed, reserved: contributed }
  // Never plan to put in more than the goal still needs.
  const needed = Math.max(0, goal.target - goalSaved(state, goal)) + contributed
  const planned = Math.min(perPeriod(goal.monthlyPlan, period), needed)
  return { contributed, reserved: Math.max(planned, contributed) }
}

export function spentByCategory(state: AppState, period: Period): Record<CategoryId, Cents> {
  const totals = Object.fromEntries(CATEGORY_IDS.map((id) => [id, 0])) as Record<CategoryId, Cents>
  for (const t of state.transactions) {
    if (t.type === 'expense' && t.category && inPeriod(t.date, period)) totals[t.category] += t.amount
  }
  return totals
}

export interface Summary {
  carryover: Cents
  incomeReceived: Cents
  incomeExpected: Cents
  billsPaid: Cents
  billsDue: Cents
  /** What safe to spend takes off for bills, with split bills at their share. */
  billsCounted: Cents
  /** The part of billsCounted that comes from split bills. */
  splitCounted: Cents
  /** What split bills really cost in this period, paid or due. */
  splitActual: Cents
  /** Envelope money not used yet. Envelope money already used is in `spent`. */
  envelopesLeft: Cents
  goals: Cents
  spent: Cents
  safeToSpend: Cents
  daysLeft: number
  perDay: Cents
  /** How far checking would fall short if all of safe to spend were spent. */
  checkingShort: Cents
  /** Money that has actually moved: received minus paid and spent. */
  cashFlow: Cents
}

export function summarize(state: AppState, period: Period, today: ISODate): Summary {
  const inside = state.transactions.filter((t) => inPeriod(t.date, period))
  const total = (type: string) =>
    sum(
      inside.filter((t) => t.type === type),
      (t) => t.amount,
    )
  const incomeReceived = total('income')
  const billsPaid = total('bill')
  const spent = total('expense')
  const incomeExpected = sum(state.income, (s) => s.amount * dueDates(s, period).length)
  const billsDue = sum(state.bills, (b) => b.amount * dueDates(b, period).length)

  const byCategory = spentByCategory(state, period)
  const envelopesLeft =
    period.when === 'past'
      ? 0
      : sum(CATEGORY_IDS, (id) =>
          Math.max(0, perPeriod(state.envelopes[id], period) - byCategory[id]),
        )
  const goals = sum(state.goals, (g) => goalForPeriod(state, g, period).reserved)

  const splitBills = state.bills.filter((b) => isSplit(b, state, period))
  const splitIds = new Set(splitBills.map((b) => b.id))
  const splitActual =
    sum(
      inside.filter((t) => t.type === 'bill' && splitIds.has(t.sourceId ?? '')),
      (t) => t.amount,
    ) + sum(splitBills, (b) => b.amount * dueDates(b, period).length)
  // A past period only counts split bills that were already being paid by then.
  const splitCounted = sum(
    splitBills.filter(
      (b) =>
        period.when !== 'past' ||
        state.transactions.some((t) => t.sourceId === b.id && t.date <= period.end),
    ),
    (b) => splitShare(b, state.settings),
  )
  const billsCounted = billsPaid + billsDue - splitActual + splitCounted

  const carried = carryover(state, period)
  const safeToSpend =
    carried.amount +
    incomeReceived +
    incomeExpected -
    billsCounted -
    envelopesLeft -
    goals -
    spent

  // Splitting assumes earlier paychecks set money aside, and a carryover typed in
  // by hand can be wrong. Either way, check that the money is really there.
  const checking = state.accounts.filter((a) => a.type === 'checking')
  const uncommitted =
    sum(checking, (a) => a.balance) + incomeExpected - billsDue - envelopesLeft
  const checkingShort =
    period.when === 'current' && checking.length && (splitCounted || carried.isSet)
      ? Math.max(0, Math.max(0, safeToSpend) - uncommitted)
      : 0

  const daysLeft =
    period.when === 'past' ? 0 : period.when === 'future' ? period.days : diffDays(today, period.end) + 1

  return {
    carryover: carried.amount,
    incomeReceived,
    incomeExpected,
    billsPaid,
    billsDue,
    billsCounted,
    splitCounted,
    splitActual,
    envelopesLeft,
    goals,
    spent,
    safeToSpend,
    daysLeft,
    perDay: daysLeft ? Math.max(0, Math.floor(safeToSpend / daysLeft)) : 0,
    checkingShort,
    cashFlow: incomeReceived - billsPaid - spent,
  }
}

export const isDebt = (account: Account) => account.type === 'credit' || account.type === 'loan'

export function netWorth(accounts: Account[]) {
  const assets = sum(
    accounts.filter((a) => !isDebt(a)),
    (a) => a.balance,
  )
  const debts = sum(accounts.filter(isDebt), (a) => a.balance)
  return { assets, debts, total: assets - debts }
}

export const upcomingBills = (bills: Bill[]) =>
  [...bills].sort((a, b) => a.nextDate.localeCompare(b.nextDate) || b.amount - a.amount)

/** Newest first. Same-day entries keep the most recently logged on top. */
export const newestFirst = (state: AppState) =>
  state.transactions
    .map((t, i) => ({ t, i }))
    .sort((a, b) => b.t.date.localeCompare(a.t.date) || b.i - a.i)
    .map(({ t }) => t)

export function monthlyCashFlow(state: AppState, lastMonth: ISODate, count = 6) {
  const months = Array.from({ length: count }, (_, i) => ({
    month: addMonths(monthStart(lastMonth), i - count + 1),
    income: 0,
    expenses: 0,
  }))
  const byKey = new Map(months.map((m) => [monthKey(m.month), m]))
  for (const t of state.transactions) {
    const month = byKey.get(monthKey(t.date))
    if (!month) continue
    if (t.type === 'income') month.income += t.amount
    else if (t.type === 'expense' || t.type === 'bill') month.expenses += t.amount
  }
  return months
}

export function dailySpending(state: AppState, period: Period, today: ISODate) {
  const days = Array.from({ length: period.days }, (_, i) => {
    const date = addDays(period.start, i)
    return { date, day: dayOfMonth(date), spent: 0, isToday: date === today }
  })
  for (const t of state.transactions) {
    if (t.type === 'expense' && inPeriod(t.date, period)) {
      days[diffDays(period.start, t.date)].spent += t.amount
    }
  }
  const elapsed =
    period.when === 'past'
      ? period.days
      : period.when === 'future'
        ? 0
        : diffDays(period.start, today) + 1
  const soFar = sum(days.slice(0, elapsed), (d) => d.spent)
  return { days, average: elapsed ? Math.round(soFar / elapsed) : 0 }
}
