import { ArrowLeftRight, Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { AccountSelect } from '../components/AccountSelect'
import { FormModal, SelectField, TextField } from '../components/FormModal'
import { PagedTable, RowActions } from '../components/PagedTable'
import { Empty, Stats } from '../components/ui'
import { addTransaction, deleteAccount, newId, saveAccount } from '../lib/actions'
import { isDebt, netWorth } from '../lib/budget'
import { money, parseMoney, toInput } from '../lib/money'
import { useStore } from '../state/store'
import type { Account, AccountType } from '../types'

const TYPES: Record<AccountType, string> = {
  checking: 'Checking',
  savings: 'Savings',
  investment: 'Investment',
  credit: 'Credit card',
  loan: 'Loan',
}

export function AccountsView() {
  const { state } = useStore()
  const [form, setForm] = useState<{ account?: Account } | null>(null)
  const [moving, setMoving] = useState(false)
  const worth = netWorth(state.accounts)
  const add = (
    <button type="button" className="btn-quiet !h-8" onClick={() => setForm({})}>
      <Plus className="size-4" aria-hidden />
      Add account
    </button>
  )

  return (
    <>
      <Stats
        items={[
          { label: 'Net worth', value: money(worth.total), note: 'as of today' },
          { label: 'What you own', value: money(worth.assets) },
          { label: 'What you owe', value: money(worth.debts) },
        ]}
      />
      <PagedTable
        title="Accounts"
        toolbar={
          <>
            {state.accounts.length > 1 && (
              <button type="button" className="btn-quiet !h-8" onClick={() => setMoving(true)}>
                <ArrowLeftRight className="size-4" aria-hidden />
                Move money
              </button>
            )}
            {state.accounts.length > 0 && add}
          </>
        }
        rows={[...state.accounts].sort((a, b) => Number(isDebt(a)) - Number(isDebt(b)))}
        empty={<Empty action={add}>Add your accounts, cards and loans to see your net worth.</Empty>}
        columns={[
          { header: 'Account', cell: (account) => <span className="font-semibold">{account.name}</span> },
          { header: 'Type', cell: (account) => TYPES[account.type], className: 'text-muted' },
          {
            header: 'Balance',
            align: 'right',
            cell: (account) => (
              <span className={`font-semibold whitespace-nowrap tabular-nums ${isDebt(account) || account.balance < 0 ? 'text-truffle' : ''}`}>
                {money(account.balance)}
                {isDebt(account) && ' owed'}
              </span>
            ),
          },
          {
            header: 'Actions',
            hideHeader: true,
            align: 'right',
            className: 'w-16',
            cell: (account) => (
              <RowActions>
                <button type="button" className="btn-icon" aria-label={`Edit ${account.name}`} onClick={() => setForm({ account })}>
                  <Pencil className="size-4" />
                </button>
              </RowActions>
            ),
          },
        ]}
      />
      {form && <AccountForm account={form.account} onClose={() => setForm(null)} />}
      {moving && <MoveMoneyForm onClose={() => setMoving(false)} />}
    </>
  )
}

function AccountForm({ account, onClose }: { account?: Account; onClose: () => void }) {
  const { commit } = useStore()
  const [name, setName] = useState(account?.name ?? '')
  const [type, setType] = useState<AccountType>(account?.type ?? 'checking')
  const [balance, setBalance] = useState(account ? toInput(account.balance) : '')
  const debt = type === 'credit' || type === 'loan'

  function submit() {
    // Unlike other amounts, a balance can be below zero, e.g. when overdrawn.
    const negative = balance.trim().startsWith('-')
    const cents = parseMoney(balance.trim().replace(/^-/, '') || '0')
    if (!name.trim()) return 'Give the account a name.'
    if (cents === null) return 'Enter a balance like 1250.00.'
    const next: Account = {
      id: account?.id ?? newId(),
      name: name.trim(),
      type,
      balance: negative ? -cents : cents,
    }
    commit((s) => saveAccount(s, next), `${next.name} saved`)
  }

  return (
    <FormModal
      title={account ? `Edit ${account.name}` : 'Add account'}
      onSubmit={submit}
      onDelete={account && (() => commit((s) => deleteAccount(s, account.id), `${account.name} deleted`))}
      onClose={onClose}
    >
      <TextField label="Name" value={name} onChange={setName} autoFocus />
      <SelectField label="Type" value={type} onChange={setType} options={TYPES} />
      <TextField label={debt ? 'Amount you owe' : 'Balance today'} value={balance} onChange={setBalance} money />
    </FormModal>
  )
}

function MoveMoneyForm({ onClose }: { onClose: () => void }) {
  const { state, today, commit } = useStore()
  const [amount, setAmount] = useState('')
  const [from, setFrom] = useState(state.accounts[0]?.id ?? '')
  const [to, setTo] = useState(state.accounts.find((a) => a.type === 'credit')?.id ?? state.accounts[1]?.id ?? '')

  function submit() {
    const cents = parseMoney(amount)
    if (!cents) return 'Enter an amount above zero, like 100.00.'
    if (!from || !to) return 'Choose both accounts.'
    if (from === to) return 'Choose two different accounts.'
    const target = state.accounts.find((a) => a.id === to)!
    commit(
      (s) =>
        addTransaction(s, {
          type: 'transfer',
          date: today,
          description: isDebt(target) ? `${target.name} payment` : `Transfer to ${target.name}`,
          amount: cents,
          accountId: from,
          toAccountId: to,
        }),
      `${money(cents)} moved to ${target.name}`,
    )
  }

  return (
    <FormModal title="Move money" submitLabel="Move money" onSubmit={submit} onClose={onClose}>
      <AccountSelect label="From" value={from} onChange={setFrom} />
      <AccountSelect label="To" value={to} onChange={setTo} />
      <div className="col-span-2">
        <TextField label="Amount" value={amount} onChange={setAmount} money autoFocus hint="Use this for card payments too. It doesn’t count as spending." />
      </div>
    </FormModal>
  )
}
