import type {
  Account,
  AppState,
  Bill,
  Cents,
  Contribution,
  Goal,
  IncomeSource,
  ISODate,
  Recurring,
  Transaction,
} from '../types'
import { isDebt } from './budget'
import { nextOccurrence } from './dates'

/** Pure state updates. Every function returns a new state. */

export const newId = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

function applyToAccounts(accounts: Account[], t: Transaction, sign: 1 | -1): Account[] {
  return accounts.map((account) => {
    let change = 0
    if (account.id === t.accountId) change += t.type === 'income' ? t.amount : -t.amount
    if (t.type === 'transfer' && account.id === t.toAccountId) change += t.amount
    if (!change) return account
    // Money leaving a card or loan raises what is owed on it.
    const direction = isDebt(account) ? -1 : 1
    return { ...account, balance: account.balance + change * sign * direction }
  })
}

export function addTransaction(state: AppState, t: Omit<Transaction, 'id'>): AppState {
  const full = { ...t, id: newId() }
  return {
    ...state,
    transactions: [...state.transactions, full],
    accounts: applyToAccounts(state.accounts, full, 1),
  }
}

export function updateTransaction(state: AppState, next: Transaction): AppState {
  const previous = state.transactions.find((t) => t.id === next.id)
  if (!previous) return state
  return {
    ...state,
    transactions: state.transactions.map((t) => (t.id === next.id ? next : t)),
    accounts: applyToAccounts(applyToAccounts(state.accounts, previous, -1), next, 1),
  }
}

export function deleteTransaction(state: AppState, id: string): AppState {
  const removed = state.transactions.find((t) => t.id === id)
  if (!removed) return state
  const transactions = state.transactions.filter((t) => t.id !== id)

  // Deleting the latest payment makes that bill (or paycheck) due again.
  const reopen = <T extends Recurring>(item: T): T => {
    if (item.id !== removed.sourceId || !removed.dueDate || removed.dueDate >= item.nextDate) {
      return item
    }
    const hasLater = transactions.some(
      (t) => t.sourceId === item.id && t.dueDate && t.dueDate > removed.dueDate!,
    )
    return hasLater ? item : { ...item, nextDate: removed.dueDate }
  }
  return {
    ...state,
    transactions,
    accounts: applyToAccounts(state.accounts, removed, -1),
    bills: state.bills.map(reopen),
    income: state.income.map(reopen),
  }
}

const advance = <T extends Recurring>(item: T): T => ({
  ...item,
  nextDate: nextOccurrence(item.nextDate, item.frequency, item.anchorDay),
})

function settle(state: AppState, item: Recurring, type: 'bill' | 'income', today: ISODate) {
  return addTransaction(state, {
    type,
    date: today,
    description: item.name,
    amount: item.amount,
    accountId: item.accountId,
    sourceId: item.id,
    dueDate: item.nextDate,
  })
}

export function payBill(state: AppState, id: string, today: ISODate): AppState {
  const bill = state.bills.find((b) => b.id === id)
  if (!bill) return state
  return {
    ...settle(state, bill, 'bill', today),
    bills: state.bills.map((b) => (b.id === id ? advance(b) : b)),
  }
}

export function receiveIncome(state: AppState, id: string, today: ISODate): AppState {
  const source = state.income.find((s) => s.id === id)
  if (!source) return state
  return {
    ...settle(state, source, 'income', today),
    income: state.income.map((s) => (s.id === id ? advance(s) : s)),
  }
}

export function contribute(
  state: AppState,
  goalId: string,
  amount: Cents,
  date: ISODate,
): AppState {
  const entry: Contribution = { id: newId(), goalId, amount, date }
  return { ...state, contributions: [...state.contributions, entry] }
}

/** Sets a period's carryover by hand, or goes back to the automatic amount with null. */
export function setCarryover(state: AppState, key: string, amount: Cents | null): AppState {
  const carryovers = { ...state.carryovers }
  if (amount === null) delete carryovers[key]
  else carryovers[key] = amount
  return { ...state, carryovers }
}

function upsert<T extends { id: string }>(items: T[], item: T): T[] {
  return items.some((i) => i.id === item.id)
    ? items.map((i) => (i.id === item.id ? item : i))
    : [...items, item]
}

export const saveBill = (s: AppState, b: Bill): AppState => ({ ...s, bills: upsert(s.bills, b) })
export const saveIncome = (s: AppState, i: IncomeSource): AppState => ({
  ...s,
  income: upsert(s.income, i),
})
export const saveAccount = (s: AppState, a: Account): AppState => ({
  ...s,
  accounts: upsert(s.accounts, a),
})
export const saveGoal = (s: AppState, g: Goal): AppState => ({ ...s, goals: upsert(s.goals, g) })

export const deleteBill = (s: AppState, id: string): AppState => ({
  ...s,
  bills: s.bills.filter((b) => b.id !== id),
})
export const deleteIncome = (s: AppState, id: string): AppState => ({
  ...s,
  income: s.income.filter((i) => i.id !== id),
})
export const deleteAccount = (s: AppState, id: string): AppState => ({
  ...s,
  accounts: s.accounts.filter((a) => a.id !== id),
})
export const deleteGoal = (s: AppState, id: string): AppState => ({
  ...s,
  goals: s.goals.filter((g) => g.id !== id),
  contributions: s.contributions.filter((c) => c.goalId !== id),
})
