import { useState } from 'react'
import { deleteBill, deleteIncome, newId, saveBill, saveIncome } from '../lib/actions'
import { dayOfMonth } from '../lib/dates'
import { parseMoney, toInput } from '../lib/money'
import { useStore } from '../state/store'
import type { Bill, Frequency, IncomeSource } from '../types'
import { AccountSelect } from './AccountSelect'
import { FormModal, SelectField, TextField } from './FormModal'
import { Field } from './ui'

export const FREQUENCIES: Record<Frequency, string> = {
  weekly: 'Every week',
  biweekly: 'Every 2 weeks',
  monthly: 'Every month',
  quarterly: 'Every 3 months',
  yearly: 'Every year',
}

/** Adds or edits a bill or a source of income. */
export function RecurringForm({
  type,
  item,
  onClose,
}: {
  type: 'bill' | 'income'
  item?: Bill | IncomeSource
  onClose: () => void
}) {
  const { state, today, commit } = useStore()
  const [name, setName] = useState(item?.name ?? '')
  const [amount, setAmount] = useState(item ? toInput(item.amount) : '')
  const [frequency, setFrequency] = useState<Frequency>(
    item?.frequency ?? (type === 'bill' ? 'monthly' : 'biweekly'),
  )
  const [nextDate, setNextDate] = useState(item?.nextDate ?? today)
  const [accountId, setAccountId] = useState(item?.accountId ?? state.accounts[0]?.id ?? '')
  const [autopay, setAutopay] = useState(item && 'autopay' in item ? item.autopay : false)
  const [split, setSplit] = useState(item && 'split' in item ? !!item.split : false)
  const isBill = type === 'bill'

  function submit() {
    const cents = parseMoney(amount)
    if (!name.trim()) return 'Give it a name.'
    if (!cents) return 'Enter an amount above zero, like 45.00.'
    const base = {
      id: item?.id ?? newId(),
      name: name.trim(),
      amount: cents,
      frequency,
      nextDate,
      // An unchanged date keeps its anchor, so a bill due on the 31st stays on the 31st.
      anchorDay: item && item.nextDate === nextDate ? item.anchorDay : dayOfMonth(nextDate),
      accountId,
    }
    commit(
      (s) => (isBill ? saveBill(s, { ...base, autopay, split }) : saveIncome(s, base)),
      `${base.name} saved`,
    )
  }

  return (
    <FormModal
      title={`${item ? 'Edit' : 'Add'} ${isBill ? 'bill' : 'income'}`}
      onSubmit={submit}
      onDelete={
        item &&
        (() =>
          commit(
            (s) => (isBill ? deleteBill(s, item.id) : deleteIncome(s, item.id)),
            `${item.name} deleted`,
          ))
      }
      onClose={onClose}
    >
      <TextField label="Name" value={name} onChange={setName} autoFocus />
      <TextField label="Amount" value={amount} onChange={setAmount} money />
      <SelectField label="How often" value={frequency} onChange={setFrequency} options={FREQUENCIES} />
      <Field label={isBill ? 'Next due' : 'Next payday'}>
        {(id) => (
          <input id={id} type="date" value={nextDate} onChange={(event) => event.target.value && setNextDate(event.target.value)} className="field" />
        )}
      </Field>
      <AccountSelect label={isBill ? 'Paid from' : 'Paid into'} value={accountId} onChange={setAccountId} />
      {isBill && (
        <label className="flex items-center gap-2 self-end pb-2 text-sm">
          <input type="checkbox" checked={autopay} onChange={(event) => setAutopay(event.target.checked)} className="size-4 accent-ink" />
          On autopay
        </label>
      )}
      {isBill && (
        <label className="col-span-2 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={split} onChange={(event) => setSplit(event.target.checked)} className="size-4 accent-ink" />
          Split across paychecks
        </label>
      )}
    </FormModal>
  )
}
