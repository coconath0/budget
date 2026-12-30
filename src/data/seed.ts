import { addDays, addMonths, dayOfMonth, diffDays, monthStart, nextOccurrence } from '../lib/dates'
import type { AppState, Bill, CategoryId, ISODate, Preset, Transaction } from '../types'

const PRESETS: Preset[] = [
  { id: 'preset-coffee', label: 'Coffee', amount: 500, category: 'dining' },
  { id: 'preset-lunch', label: 'Lunch', amount: 1500, category: 'dining' },
  { id: 'preset-groceries', label: 'Groceries', amount: 8000, category: 'groceries' },
  { id: 'preset-gas', label: 'Gas', amount: 4500, category: 'transport' },
]

export function emptyState(today: ISODate): AppState {
  return {
    version: 1,
    accounts: [],
    transactions: [],
    bills: [],
    income: [],
    envelopes: {
      groceries: 0,
      dining: 0,
      transport: 0,
      shopping: 0,
      health: 0,
      fun: 0,
      home: 0,
      personal: 0,
    },
    goals: [],
    contributions: [],
    presets: PRESETS,
    settings: { periodMode: 'pay', payAnchor: today, payLength: 14 },
  }
}

/** Small seeded generator, so the sample looks the same every time it is loaded on a given day. */
function randomizer(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** chance per day, then the amount range in cents. */
const HABITS: {
  category: CategoryId
  names: string[]
  chance: number
  min: number
  max: number
  account: 'checking' | 'card'
}[] = [
  { category: 'groceries', names: ['Weekly food shop', 'Corner market', 'Farmers market'], chance: 0.24, min: 2200, max: 8600, account: 'checking' },
  { category: 'dining', names: ['Iced latte', 'Coffee'], chance: 0.34, min: 450, max: 795, account: 'card' },
  { category: 'dining', names: ['Lunch out', 'Taco night', 'Ramen', 'Pizza delivery'], chance: 0.2, min: 1250, max: 3400, account: 'card' },
  { category: 'transport', names: ['Gas', 'Parking', 'Train ticket'], chance: 0.14, min: 900, max: 4800, account: 'card' },
  { category: 'shopping', names: ['New shoes', 'Online order', 'Birthday gift', 'Books'], chance: 0.09, min: 1800, max: 7200, account: 'card' },
  { category: 'health', names: ['Pharmacy', 'Vitamins'], chance: 0.05, min: 900, max: 3200, account: 'checking' },
  { category: 'fun', names: ['Movie night', 'Concert ticket', 'Museum'], chance: 0.08, min: 1400, max: 5200, account: 'card' },
  { category: 'home', names: ['Cleaning supplies', 'Houseplant', 'Hardware store'], chance: 0.06, min: 1100, max: 4600, account: 'checking' },
  { category: 'personal', names: ['Haircut', 'Skincare'], chance: 0.05, min: 1600, max: 4200, account: 'card' },
]

const BILLS: { name: string; amount: number; day: number; autopay: boolean; split?: boolean }[] = [
  { name: 'Rent', amount: 145000, day: 1, autopay: false, split: true },
  { name: 'Gym', amount: 3500, day: 5, autopay: true },
  { name: 'Electric and gas', amount: 8640, day: 12, autopay: false },
  { name: 'Car payment', amount: 28500, day: 15, autopay: true },
  { name: 'Internet', amount: 6000, day: 18, autopay: true },
  { name: 'Phone', amount: 4500, day: 22, autopay: true },
  { name: 'Car insurance', amount: 14200, day: 28, autopay: false },
  { name: 'Music streaming', amount: 1199, day: 30, autopay: true },
]

const PAYCHECK = 291540
const SIDE_INCOME = 24000

/** Six months of realistic history, always ending today. */
export function sampleState(today: ISODate): AppState {
  const random = randomizer(20)
  const historyStart = addMonths(monthStart(today), -5)
  const lastPayday = addDays(today, -7)
  const state = emptyState(today)
  const transactions: Transaction[] = []

  for (let date = historyStart; date <= today; date = addDays(date, 1)) {
    for (const habit of HABITS) {
      if (random() >= habit.chance) continue
      transactions.push({
        id: `sample-${transactions.length}`,
        type: 'expense',
        date,
        description: habit.names[Math.floor(random() * habit.names.length)],
        amount: Math.round(habit.min + random() * (habit.max - habit.min)),
        category: habit.category,
        accountId: habit.account,
      })
    }
  }

  const bills: Bill[] = BILLS.map((bill, i) => {
    const id = `bill-${i}`
    let due = addMonths(historyStart, 0, bill.day)
    // Anything due today is left unpaid, so there is something to mark paid.
    while (due < today) {
      transactions.push({
        id: `sample-${transactions.length}`,
        type: 'bill',
        date: due,
        description: bill.name,
        amount: bill.amount,
        accountId: 'checking',
        sourceId: id,
        dueDate: due,
      })
      due = nextOccurrence(due, 'monthly', bill.day)
    }
    return {
      id,
      name: bill.name,
      amount: bill.amount,
      frequency: 'monthly',
      nextDate: due,
      anchorDay: bill.day,
      accountId: 'checking',
      autopay: bill.autopay,
      split: bill.split ?? false,
    }
  })

  const goals: AppState['goals'] = [
    { id: 'goal-emergency', name: 'Emergency fund', kind: 'goal', target: 1000000, openingSaved: 415000, monthlyPlan: 25000 },
    { id: 'goal-vacation', name: 'Vacation', kind: 'fund', target: 240000, openingSaved: 62000, monthlyPlan: 15000 },
    { id: 'goal-car', name: 'Car maintenance', kind: 'fund', target: 90000, openingSaved: 18000, monthlyPlan: 6000 },
    { id: 'goal-laptop', name: 'New laptop', kind: 'goal', target: 160000, openingSaved: 21500, monthlyPlan: 7500 },
  ]
  const contributions: AppState['contributions'] = []

  const firstPayday = addDays(lastPayday, -14 * Math.floor(diffDays(historyStart, lastPayday) / 14))
  for (let date = firstPayday; date <= lastPayday; date = addDays(date, 14)) {
    transactions.push({
      id: `sample-${transactions.length}`,
      type: 'income',
      date,
      description: 'Paycheck',
      amount: PAYCHECK,
      accountId: 'checking',
      sourceId: 'income-paycheck',
      dueDate: date,
    })
    for (const goal of goals) {
      contributions.push({
        id: `sample-c${contributions.length}`,
        goalId: goal.id,
        date,
        amount: Math.round((goal.monthlyPlan * 12) / 26),
      })
    }
  }

  let sideDate = addMonths(historyStart, 0, 20)
  while (sideDate < today) {
    transactions.push({
      id: `sample-${transactions.length}`,
      type: 'income',
      date: sideDate,
      description: 'Freelance work',
      amount: SIDE_INCOME,
      accountId: 'checking',
      sourceId: 'income-side',
      dueDate: sideDate,
    })
    sideDate = nextOccurrence(sideDate, 'monthly', 20)
  }

  return {
    ...state,
    accounts: [
      { id: 'checking', name: 'Everyday checking', type: 'checking', balance: 328460 },
      { id: 'savings', name: 'Savings', type: 'savings', balance: 945000 },
      { id: 'retirement', name: 'Retirement', type: 'investment', balance: 1872000 },
      { id: 'card', name: 'Credit card', type: 'credit', balance: 64218 },
      { id: 'car-loan', name: 'Car loan', type: 'loan', balance: 891000 },
    ],
    transactions,
    bills,
    income: [
      { id: 'income-paycheck', name: 'Paycheck', amount: PAYCHECK, frequency: 'biweekly', nextDate: addDays(lastPayday, 14), anchorDay: dayOfMonth(lastPayday), accountId: 'checking' },
      { id: 'income-side', name: 'Freelance work', amount: SIDE_INCOME, frequency: 'monthly', nextDate: sideDate, anchorDay: 20, accountId: 'checking' },
    ],
    envelopes: {
      groceries: 48000,
      dining: 26000,
      transport: 16000,
      shopping: 15000,
      health: 5000,
      fun: 9000,
      home: 7000,
      personal: 6000,
    },
    goals,
    contributions,
    settings: { periodMode: 'pay', payAnchor: lastPayday, payLength: 14 },
  }
}
