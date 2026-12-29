import { ArrowLeftRight, CalendarClock, Wallet } from 'lucide-react'
import { CATEGORIES } from '../data/categories'
import { money } from '../lib/money'
import type { Transaction } from '../types'

export function TransactionIcon({ transaction: t }: { transaction: Transaction }) {
  const Icon =
    t.type === 'expense' && t.category
      ? CATEGORIES[t.category].icon
      : t.type === 'income'
        ? Wallet
        : t.type === 'transfer'
          ? ArrowLeftRight
          : CalendarClock
  return (
    <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-canvas text-ink">
      <Icon className="size-4" aria-hidden />
    </span>
  )
}

export function transactionKind(t: Transaction) {
  if (t.type === 'expense') return t.category ? CATEGORIES[t.category].label : 'Spending'
  return { bill: 'Bill', income: 'Income', transfer: 'Transfer' }[t.type]
}

export function SignedAmount({ transaction: t }: { transaction: Transaction }) {
  const sign = t.type === 'income' ? '+' : t.type === 'transfer' ? '' : '−'
  const color = t.type === 'income' || t.type === 'transfer' ? 'text-ink' : 'text-truffle'
  return (
    <span className={`shrink-0 font-semibold tabular-nums ${color}`}>
      {sign}
      {money(t.amount)}
    </span>
  )
}
