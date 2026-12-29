import { describe, expect, it } from 'vitest'
import { emptyState, sampleState } from '../data/seed'
import type { AppState, Bill } from '../types'
import {
  addTransaction,
  contribute,
  deleteTransaction,
  payBill,
  updateTransaction,
} from './actions'
import { dailySpending, dueDates, getPeriod, netWorth, perPeriod, summarize } from './budget'
import { addMonths, nextOccurrence } from './dates'
import { parseMoney } from './money'
import { parseBackup, serializeBackup } from './storage'

const TODAY = '2026-12-28'

const rent: Bill = {
  id: 'rent',
  name: 'Rent',
  amount: 100000,
  frequency: 'monthly',
  nextDate: '2026-12-30',
  anchorDay: 30,
  accountId: 'chk',
  autopay: false,
}

function base(): AppState {
  return {
    ...emptyState(TODAY),
    accounts: [
      { id: 'chk', name: 'Checking', type: 'checking', balance: 200000 },
      { id: 'card', name: 'Card', type: 'credit', balance: 50000 },
    ],
    settings: { periodMode: 'month', payAnchor: '2026-12-21', payLength: 14 },
  }
}

describe('dates', () => {
  it('returns to the 31st after a short month', () => {
    const feb = nextOccurrence('2026-01-31', 'monthly', 31)
    expect(feb).toBe('2026-02-28')
    expect(nextOccurrence(feb, 'monthly', 31)).toBe('2026-03-31')
  })
  it('crosses the year boundary both ways', () => {
    expect(addMonths('2026-12-15', 1)).toBe('2027-01-15')
    expect(addMonths('2026-01-15', -1)).toBe('2025-12-15')
  })
})

describe('periods', () => {
  it('finds the pay period around today, including before the anchor', () => {
    const settings = { periodMode: 'pay', payAnchor: '2027-01-04', payLength: 14 } as const
    expect(getPeriod(settings, TODAY, 0)).toMatchObject({ start: '2026-12-21', end: '2027-01-03' })
    expect(getPeriod(settings, TODAY, -1)).toMatchObject({ start: '2026-12-07', when: 'past' })
  })
  it('scales monthly amounts to a two-week period', () => {
    const settings = { periodMode: 'pay', payAnchor: '2026-12-21', payLength: 14 } as const
    expect(perPeriod(26000, getPeriod(settings, TODAY, 0))).toBe(12000)
  })
})

describe('safe to spend', () => {
  it('counts envelope spending once', () => {
    let state = base()
    state.envelopes.groceries = 30000
    state = addTransaction(state, { type: 'income', date: TODAY, description: 'Pay', amount: 100000, accountId: 'chk' })
    const period = getPeriod(state.settings, TODAY, 0)
    const before = summarize(state, period, TODAY).safeToSpend
    expect(before).toBe(70000)

    const buy = (amount: number) =>
      summarize(
        addTransaction(state, { type: 'expense', category: 'groceries', date: TODAY, description: 'Food', amount, accountId: 'chk' }),
        period,
        TODAY,
      ).safeToSpend
    expect(buy(20000)).toBe(70000) // inside the envelope
    expect(buy(35000)).toBe(65000) // 50.00 over it
  })

  it('does not change when a due bill is marked paid', () => {
    const state = { ...base(), bills: [rent] }
    const period = getPeriod(state.settings, TODAY, 0)
    const paid = payBill(state, 'rent', TODAY)
    expect(summarize(paid, period, TODAY).safeToSpend).toBe(summarize(state, period, TODAY).safeToSpend)
    expect(paid.bills[0].nextDate).toBe('2027-01-30')
    expect(paid.accounts[0].balance).toBe(100000)
  })

  it('counts overdue bills in the current period only', () => {
    const late = { ...rent, nextDate: '2026-11-30' }
    const settings = base().settings
    expect(dueDates(late, getPeriod(settings, TODAY, 0))).toEqual(['2026-11-30', '2026-12-30'])
    expect(dueDates(late, getPeriod(settings, TODAY, -1))).toEqual([])
  })

  it('reserves the goal plan until contributions pass it', () => {
    const state: AppState = {
      ...base(),
      goals: [{ id: 'g', name: 'Trip', kind: 'fund', target: 100000, openingSaved: 0, monthlyPlan: 10000 }],
    }
    const period = getPeriod(state.settings, TODAY, 0)
    expect(summarize(state, period, TODAY).goals).toBe(10000)
    expect(summarize(contribute(state, 'g', 4000, TODAY), period, TODAY).goals).toBe(10000)
    expect(summarize(contribute(state, 'g', 15000, TODAY), period, TODAY).goals).toBe(15000)
  })
})

describe('accounts', () => {
  const charge = { type: 'expense', category: 'fun', date: TODAY, description: 'Show', amount: 3000, accountId: 'card' } as const

  it('raises the amount owed when spending on a card, and reverses on delete', () => {
    const state = addTransaction(base(), charge)
    expect(state.accounts[1].balance).toBe(53000)
    expect(netWorth(state.accounts).total).toBe(147000)
    expect(deleteTransaction(state, state.transactions[0].id).accounts).toEqual(base().accounts)
  })
  it('keeps net worth the same when paying off a card', () => {
    const state = addTransaction(base(), { type: 'transfer', date: TODAY, description: 'Pay card', amount: 50000, accountId: 'chk', toAccountId: 'card' })
    expect(state.accounts.map((a) => a.balance)).toEqual([150000, 0])
    expect(netWorth(state.accounts).total).toBe(netWorth(base().accounts).total)
  })
  it('moves the balance when an entry changes account', () => {
    const state = addTransaction(base(), charge)
    const moved = updateTransaction(state, { ...state.transactions[0], accountId: 'chk', amount: 1000 })
    expect(moved.accounts.map((a) => a.balance)).toEqual([199000, 50000])
  })
  it('makes a bill due again when its payment is deleted', () => {
    const paid = payBill({ ...base(), bills: [rent] }, 'rent', TODAY)
    const undone = deleteTransaction(paid, paid.transactions[0].id)
    expect(undone.bills[0]).toEqual(rent)
    expect(undone.accounts).toEqual(base().accounts)
  })
})

describe('money and backups', () => {
  it('parses amounts exactly and rejects junk', () => {
    expect(parseMoney('$1,234.5')).toBe(123450)
    expect(parseMoney('19.99')).toBe(1999)
    for (const bad of ['', '.', '-5', '1.234', 'abc', '1e3']) expect(parseMoney(bad)).toBeNull()
  })
  it('restores exactly what was backed up', () => {
    const state = sampleState(TODAY)
    expect(parseBackup(serializeBackup(state))).toEqual(state)
  })
  it('rejects files that are not backups', () => {
    expect(() => parseBackup('nope')).toThrow('JSON')
    expect(() => parseBackup('{}')).toThrow('backup')
    expect(() => parseBackup('null')).toThrow('backup')
    const broken = JSON.parse(serializeBackup(sampleState(TODAY)))
    broken.state.bills[0].nextDate = '2026-02-31'
    expect(() => parseBackup(JSON.stringify(broken))).toThrow('bills')
  })
})

describe('sample data', () => {
  it('is valid and leaves money to spend whatever day it is loaded', () => {
    for (let month = 0; month < 12; month++) {
      for (const day of ['01', '15', '28']) {
        const today = `${addMonths('2026-12-01', month).slice(0, 7)}-${day}`
        const state = sampleState(today)
        parseBackup(serializeBackup(state))
        const period = getPeriod(state.settings, today, 0)
        expect(summarize(state, period, today).safeToSpend, today).toBeGreaterThan(0)
        expect(dailySpending(state, period, today).average, today).toBeGreaterThan(0)
        expect(state.transactions.every((t) => t.date <= today)).toBe(true)
      }
    }
  })
})
