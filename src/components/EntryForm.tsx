import { X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { CATEGORIES, CATEGORY_IDS } from '../data/categories'
import { addTransaction, newId, updateTransaction } from '../lib/actions'
import { money, parseMoney, toInput } from '../lib/money'
import { useStore, type EntryModal } from '../state/store'
import type { CategoryId, Preset } from '../types'
import { AccountSelect } from './AccountSelect'
import { Modal } from './Modal'
import { Field } from './ui'

const MAX_PRESETS = 8

/** Logs an expense or income, and edits any existing entry. */
export function EntryForm({ modal }: { modal: EntryModal }) {
  const { state, today, commit, setEntryModal } = useStore()
  const edit = modal.edit
  const type = edit ? edit.type : modal.kind === 'income' ? 'income' : 'expense'
  const isExpense = type === 'expense'
  const quick = isExpense && !edit

  const [amount, setAmount] = useState(edit ? toInput(edit.amount) : '')
  const [description, setDescription] = useState(edit?.description ?? '')
  const [category, setCategory] = useState<CategoryId>(edit?.category ?? 'groceries')
  const [date, setDate] = useState(edit?.date ?? today)
  const [accountId, setAccountId] = useState(edit?.accountId ?? state.accounts[0]?.id ?? '')
  const [saveAsPreset, setSaveAsPreset] = useState(false)
  const [editingPresets, setEditingPresets] = useState(false)
  const [error, setError] = useState('')

  const close = () => setEntryModal(null)
  const account = state.accounts.find((a) => a.id === accountId)

  function logPreset(preset: Preset) {
    commit(
      (s) =>
        addTransaction(s, {
          type: 'expense',
          date: today,
          description: preset.label,
          amount: preset.amount,
          category: preset.category,
          accountId,
        }),
      `${preset.label} logged, ${money(preset.amount)}`,
    )
    close()
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    const cents = parseMoney(amount)
    if (!cents) {
      setError('Enter an amount above zero, like 12.50.')
      return
    }
    const name = description.trim() || (isExpense ? CATEGORIES[category].label : 'Income')
    const fields = {
      type,
      date,
      description: name,
      amount: cents,
      accountId,
      ...(isExpense && { category }),
    }
    commit(
      (s) => {
        if (edit) return updateTransaction(s, { ...edit, ...fields })
        const next = addTransaction(s, fields)
        return saveAsPreset
          ? {
              ...next,
              presets: [...next.presets, { id: newId(), label: name, amount: cents, category }],
            }
          : next
      },
      edit ? 'Entry updated' : `${name} logged, ${money(cents)}`,
    )
    close()
  }

  const title = edit ? 'Edit entry' : isExpense ? 'Log spend' : 'Log income'

  return (
    <Modal title={title} onClose={close}>
      {quick && state.presets.length > 0 && (
        <div className="mb-5 border-b border-oat/60 pb-5">
          <div className="mb-2 flex items-center justify-between text-xs text-muted">
            <span>
              {editingPresets
                ? 'Remove the buttons you don’t use'
                : `One tap logs it today${account ? ` to ${account.name}` : ''}`}
            </span>
            <button
              type="button"
              className="font-semibold text-ink underline underline-offset-2"
              onClick={() => setEditingPresets(!editingPresets)}
            >
              {editingPresets ? 'Done' : 'Edit'}
            </button>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {state.presets.map((preset) => {
              const Icon = CATEGORIES[preset.category].icon
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-label={
                    editingPresets
                      ? `Remove ${preset.label} button`
                      : `Log ${preset.label}, ${money(preset.amount)}`
                  }
                  onClick={() =>
                    editingPresets
                      ? commit((s) => ({
                          ...s,
                          presets: s.presets.filter((p) => p.id !== preset.id),
                        }))
                      : logPreset(preset)
                  }
                  className="relative flex min-w-0 flex-col items-center rounded-xl border border-oat bg-white/60 px-1 py-2.5 transition-colors hover:border-flame hover:bg-flame/20"
                >
                  {editingPresets && <X className="absolute top-1.5 right-1.5 size-3.5 text-truffle" aria-hidden />}
                  <Icon className="mb-1 size-5" aria-hidden />
                  <span className="w-full truncate text-center text-xs font-semibold">{preset.label}</span>
                  <span className="text-xs text-muted">{money(preset.amount)}</span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      <form onSubmit={submit} noValidate className="grid grid-cols-2 gap-3">
        <Field label="Amount">
          {(id) => (
            <input
              id={id}
              inputMode="decimal"
              autoComplete="off"
              autoFocus
              placeholder="0.00"
              value={amount}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'entry-error' : undefined}
              onChange={(event) => {
                setAmount(event.target.value)
                setError('')
              }}
              className="field"
            />
          )}
        </Field>
        <Field label="Date">
          {(id) => (
            <input id={id} type="date" required value={date} onChange={(event) => event.target.value && setDate(event.target.value)} className="field" />
          )}
        </Field>
        <div className="col-span-2">
          <Field label="What was it?">
            {(id) => (
              <input id={id} value={description} maxLength={80} placeholder={isExpense ? CATEGORIES[category].label : 'Income'} onChange={(event) => setDescription(event.target.value)} className="field" />
            )}
          </Field>
        </div>
        {isExpense && (
          <Field label="Category">
            {(id) => (
              <select id={id} value={category} onChange={(event) => setCategory(event.target.value as CategoryId)} className="field">
                {CATEGORY_IDS.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORIES[c].label}
                  </option>
                ))}
              </select>
            )}
          </Field>
        )}
        <AccountSelect label={type === 'transfer' ? 'From' : 'Account'} value={accountId} onChange={setAccountId} />
        {quick && state.presets.length < MAX_PRESETS && (
          <label className="col-span-2 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={saveAsPreset} onChange={(event) => setSaveAsPreset(event.target.checked)} className="size-4 accent-ink" />
            Also save as a one-tap button
          </label>
        )}
        {error && (
          <p id="entry-error" role="alert" className="col-span-2 text-sm font-semibold text-truffle">
            {error}
          </p>
        )}
        <div className="col-span-2 mt-1 flex justify-end gap-2">
          <button type="button" className="btn-quiet" onClick={close}>
            Cancel
          </button>
          <button type="submit" className="btn-primary">
            {edit ? 'Save changes' : isExpense ? 'Log Spend' : 'Log income'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
