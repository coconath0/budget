import { describe, expect, it } from 'vitest'
import { emptyState, sampleState } from '../data/seed'
import type { AppState, Bill } from '../types'
import {
  addTransaction,
  contribute,
  deleteTransaction,
  payBill,
  setCarryover,
  updateTransaction,
} from './actions'
import { carryover, carryoverKey, dailySpending, dueDates, getPeriod, netWorth, perPeriod, summarize } from './budget'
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
    state = setCarryover(state, carryoverKey(period), 0)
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

describe('carryover and split bills', () => {
  // Paid today, and rent bigger than the paycheck is due today too.
  const big: Bill = { ...rent, amount: 145000, nextDate: TODAY, anchorDay: 28 }
  function payday(before: number, bill: Partial<Bill> = {}, payLength: 7 | 14 = 14): AppState {
    return addTransaction(
      {
        ...base(),
        accounts: [{ id: 'chk', name: 'Checking', type: 'checking', balance: before }],
        bills: [{ ...big, ...bill }],
        settings: { periodMode: 'pay', payAnchor: TODAY, payLength },
      },
      { type: 'income', date: TODAY, description: 'Pay', amount: 140000, accountId: 'chk' },
    )
  }
  const now = (state: AppState) => getPeriod(state.settings, TODAY, 0)
  const at = (state: AppState, offset = 0) =>
    summarize(state, getPeriod(state.settings, TODAY, offset), TODAY)

  it('defaults to the checking balance from before the period', () => {
    expect(at(payday(30000))).toMatchObject({ carryover: 30000, safeToSpend: 25000 })
  })
  it('does not subtract spending twice', () => {
    const spent = addTransaction(payday(30000), { type: 'expense', category: 'fun', date: TODAY, description: 'Show', amount: 4000, accountId: 'chk' })
    expect(at(spent)).toMatchObject({ carryover: 30000, safeToSpend: 21000 })
  })
  it('uses an amount set by hand for that period only, and can go back', () => {
    const state = payday(30000)
    const set = setCarryover(state, carryoverKey(now(state)), 50000)
    expect(at(set).safeToSpend).toBe(45000)
    expect(at(set, 1).carryover).toBe(0)
    expect(at(setCarryover(set, carryoverKey(now(state)), null)).carryover).toBe(30000)
  })
  it('takes half of a monthly bill every two weeks, and a quarter every week', () => {
    expect(at(payday(0, { split: true })).billsCounted).toBe(72500)
    expect(at(payday(0, { split: true }, 7)).billsCounted).toBe(36250)
  })
  it('matches the real cash once earlier paychecks have set their part aside', () => {
    // 1,000 before: 725 held for rent, 275 free. 1,000 + 1,400 - 1,450 = 950 left.
    expect(at(payday(100000, { split: true }))).toMatchObject({ carryover: 27500, safeToSpend: 95000, checkingShort: 0 })
  })
  it('warns when nothing was set aside', () => {
    // Shows 675, but checking only has 1,400 for a 1,450 rent.
    expect(at(payday(0, { split: true }))).toMatchObject({ safeToSpend: 67500, checkingShort: 72500 })
  })
  it('stays the same after a split bill is paid', () => {
    const state = payday(100000, { split: true })
    expect(at(payBill(state, 'rent', TODAY))).toMatchObject({ safeToSpend: 95000, checkingShort: 0 })
  })
  it('holds money for a split bill that is due in a later period', () => {
    // Paid weekly and due in the second week: two of four parts should be there already.
    const state = payday(100000, { split: true, nextDate: '2027-01-05' }, 7)
    expect(carryover(state, now(state))).toMatchObject({ held: 72500, amount: 27500 })
  })
  it('ignores splitting in the month view', () => {
    const state = payday(0, { split: true })
    state.settings.periodMode = 'month'
    expect(at(state).billsCounted).toBe(145000)
  })
  it('keeps loading data saved before these options existed', () => {
    const old = JSON.parse(serializeBackup(sampleState(TODAY)))
    for (const bill of old.state.bills) delete bill.split
    delete old.state.carryovers
    expect(() => parseBackup(JSON.stringify(old))).not.toThrow()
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
