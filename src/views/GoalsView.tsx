import { Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { FormModal, SelectField, TextField } from '../components/FormModal'
import { PagedTable, RowActions } from '../components/PagedTable'
import { Empty, Progress, Stats } from '../components/ui'
import { contribute, deleteGoal, newId, saveGoal } from '../lib/actions'
import { goalForPeriod, goalSaved } from '../lib/budget'
import { money, parseMoney, toInput } from '../lib/money'
import { useStore } from '../state/store'
import type { Goal } from '../types'

export function GoalsView() {
  const { state, period } = useStore()
  const [form, setForm] = useState<{ goal?: Goal } | null>(null)
  const [adding, setAdding] = useState<Goal | null>(null)
  const total = (pick: (goal: Goal) => number) => state.goals.reduce((sum, goal) => sum + pick(goal), 0)
  const add = (
    <button type="button" className="btn-quiet !h-8" onClick={() => setForm({})}>
      <Plus className="size-4" aria-hidden />
      Add goal or fund
    </button>
  )

  return (
    <>
      <Stats
        items={[
          { label: 'Saved so far', value: money(total((g) => goalSaved(state, g))), note: `of ${money(total((g) => g.target))}` },
          { label: 'Added this period', value: money(total((g) => goalForPeriod(state, g, period).contributed)), note: period.label },
          { label: 'Planned per month', value: money(total((g) => g.monthlyPlan)) },
        ]}
      />
      <PagedTable
        title="Goals and sinking funds"
        toolbar={state.goals.length > 0 && add}
        rows={state.goals}
        rowHeight={56}
        empty={<Empty action={add}>Add something you’re saving for, like a trip or an emergency fund.</Empty>}
        columns={[
          {
            header: 'Name',
            cell: (goal) => (
              <div>
                <p className="font-semibold">{goal.name}</p>
                <p className="text-xs text-muted">{goal.kind === 'goal' ? 'Goal' : 'Sinking fund'}</p>
              </div>
            ),
          },
          {
            header: 'Progress',
            className: 'hidden w-[34%] !px-6 md:table-cell',
            cell: (goal) => <Progress value={goalSaved(state, goal)} max={goal.target} label={`${goal.name} progress`} />,
          },
          {
            header: 'Saved',
            align: 'right',
            cell: (goal) => (
              <span className="whitespace-nowrap tabular-nums">
                <span className="font-semibold">{money(goalSaved(state, goal))}</span>
                <span className="text-xs text-muted"> of {money(goal.target)}</span>
              </span>
            ),
          },
          { header: 'Per month', align: 'right', className: 'hidden text-muted tabular-nums lg:table-cell', cell: (goal) => money(goal.monthlyPlan) },
          {
            header: 'Actions',
            hideHeader: true,
            align: 'right',
            className: 'w-40',
            cell: (goal) => (
              <RowActions>
                <button type="button" className="btn-small" aria-label={`Add money to ${goal.name}`} onClick={() => setAdding(goal)}>
                  Add money
                </button>
                <button type="button" className="btn-icon" aria-label={`Edit ${goal.name}`} onClick={() => setForm({ goal })}>
                  <Pencil className="size-4" />
                </button>
              </RowActions>
            ),
          },
        ]}
      />
      {form && <GoalForm goal={form.goal} onClose={() => setForm(null)} />}
      {adding && <AddMoneyForm goal={adding} onClose={() => setAdding(null)} />}
    </>
  )
}

function AddMoneyForm({ goal, onClose }: { goal: Goal; onClose: () => void }) {
  const { today, commit } = useStore()
  const [amount, setAmount] = useState('')
  return (
    <FormModal
      title={`Add money to ${goal.name}`}
      submitLabel="Add money"
      onClose={onClose}
      onSubmit={() => {
        const cents = parseMoney(amount)
        if (!cents) return 'Enter an amount above zero, like 50.00.'
        commit((s) => contribute(s, goal.id, cents, today), `${money(cents)} added to ${goal.name}`)
      }}
    >
      <div className="col-span-2">
        <TextField
          label="Amount"
          value={amount}
          onChange={setAmount}
          money
          autoFocus
          hint="This earmarks the money. It doesn’t change any account balance."
        />
      </div>
    </FormModal>
  )
}

function GoalForm({ goal, onClose }: { goal?: Goal; onClose: () => void }) {
  const { state, commit } = useStore()
  const alreadySaved = goal ? goalSaved(state, goal) : 0
  const [name, setName] = useState(goal?.name ?? '')
  const [kind, setKind] = useState<Goal['kind']>(goal?.kind ?? 'goal')
  const [target, setTarget] = useState(goal ? toInput(goal.target) : '')
  const [saved, setSaved] = useState(toInput(alreadySaved))
  const [monthly, setMonthly] = useState(goal ? toInput(goal.monthlyPlan) : '')

  function submit() {
    const targetCents = parseMoney(target)
    const savedCents = parseMoney(saved || '0')
    const monthlyCents = parseMoney(monthly || '0')
    if (!name.trim()) return 'Give it a name.'
    if (!targetCents) return 'Enter a target above zero.'
    if (savedCents === null || monthlyCents === null) return 'Check the amounts. They should look like 50.00.'
    const next: Goal = {
      id: goal?.id ?? newId(),
      name: name.trim(),
      kind,
      target: targetCents,
      monthlyPlan: monthlyCents,
      openingSaved: (goal?.openingSaved ?? 0) + savedCents - alreadySaved,
    }
    commit((s) => saveGoal(s, next), `${next.name} saved`)
  }

  return (
    <FormModal
      title={goal ? `Edit ${goal.name}` : 'Add goal or fund'}
      onSubmit={submit}
      onDelete={goal && (() => commit((s) => deleteGoal(s, goal.id), `${goal.name} deleted`))}
      onClose={onClose}
    >
      <TextField label="Name" value={name} onChange={setName} autoFocus />
      <SelectField label="Type" value={kind} onChange={setKind} options={{ goal: 'Goal', fund: 'Sinking fund' }} />
      <TextField label="Target" value={target} onChange={setTarget} money />
      <TextField label="Saved so far" value={saved} onChange={setSaved} money />
      <TextField label="Set aside per month" value={monthly} onChange={setMonthly} money />
    </FormModal>
  )
}
