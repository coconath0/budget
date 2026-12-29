import { Pencil } from 'lucide-react'
import { useState } from 'react'
import { FormModal, TextField } from '../components/FormModal'
import { PagedTable, RowActions } from '../components/PagedTable'
import { Progress, Stats } from '../components/ui'
import { CATEGORIES, CATEGORY_IDS } from '../data/categories'
import { perPeriod, spentByCategory } from '../lib/budget'
import { money, parseMoney, toInput } from '../lib/money'
import { useStore } from '../state/store'
import type { CategoryId } from '../types'

export function BudgetView() {
  const { state, period } = useStore()
  const [editing, setEditing] = useState<CategoryId | null>(null)
  const spent = spentByCategory(state, period)
  const rows = CATEGORY_IDS.map((id) => ({
    id,
    monthly: state.envelopes[id],
    limit: perPeriod(state.envelopes[id], period),
    spent: spent[id],
  }))
  const total = (pick: (row: (typeof rows)[number]) => number) => rows.reduce((sum, row) => sum + pick(row), 0)
  const overBy = total((r) => Math.max(0, r.spent - r.limit))

  return (
    <>
      <Stats
        items={[
          { label: 'In envelopes this period', value: money(total((r) => r.limit)), note: period.label },
          { label: 'Spent', value: money(total((r) => r.spent)) },
          {
            label: 'Left in envelopes',
            value: money(total((r) => Math.max(0, r.limit - r.spent))),
            note: overBy ? `${money(overBy)} spent beyond envelopes` : undefined,
          },
        ]}
      />
      <PagedTable
        title="Envelopes"
        rows={rows}
        empty={null}
        toolbar={
          period.mode === 'pay' && (
            <p className="text-xs text-muted">Monthly amounts are split across your pay periods.</p>
          )
        }
        columns={[
          {
            header: 'Category',
            cell: (row) => {
              const { icon: Icon, label } = CATEGORIES[row.id]
              return (
                <span className="flex items-center gap-3 font-semibold">
                  <span className="flex size-7 items-center justify-center rounded-lg bg-canvas">
                    <Icon className="size-4" aria-hidden />
                  </span>
                  {label}
                </span>
              )
            },
          },
          { header: 'Per month', align: 'right', className: 'hidden text-muted tabular-nums md:table-cell', cell: (row) => money(row.monthly) },
          {
            header: 'Used this period',
            className: 'hidden w-[34%] !px-6 md:table-cell',
            cell: (row) => (
              <Progress value={row.spent} max={row.limit || row.spent} over={row.spent > row.limit} label={`${CATEGORIES[row.id].label} used`} />
            ),
          },
          {
            header: 'Spent',
            align: 'right',
            cell: (row) => (
              <span className="whitespace-nowrap tabular-nums">
                <span className="font-semibold">{money(row.spent)}</span>
                <span className="text-xs text-muted"> of {money(row.limit)}</span>
              </span>
            ),
          },
          {
            header: 'Left',
            align: 'right',
            cell: (row) => {
              const left = row.limit - row.spent
              return (
                <span className={`font-semibold whitespace-nowrap tabular-nums ${left < 0 ? 'text-truffle' : ''}`}>
                  {left < 0 ? `${money(-left)} over` : money(left)}
                </span>
              )
            },
          },
          {
            header: 'Actions',
            hideHeader: true,
            align: 'right',
            className: 'w-14',
            cell: (row) => (
              <RowActions>
                <button type="button" className="btn-icon" aria-label={`Edit ${CATEGORIES[row.id].label} envelope`} onClick={() => setEditing(row.id)}>
                  <Pencil className="size-4" />
                </button>
              </RowActions>
            ),
          },
        ]}
      />
      {editing && <EnvelopeForm category={editing} onClose={() => setEditing(null)} />}
    </>
  )
}

function EnvelopeForm({ category, onClose }: { category: CategoryId; onClose: () => void }) {
  const { state, commit } = useStore()
  const [amount, setAmount] = useState(toInput(state.envelopes[category]))
  const { label } = CATEGORIES[category]
  return (
    <FormModal
      title={`${label} envelope`}
      onClose={onClose}
      onSubmit={() => {
        const cents = parseMoney(amount)
        if (cents === null) return 'Enter an amount, or 0 for no envelope.'
        commit((s) => ({ ...s, envelopes: { ...s.envelopes, [category]: cents } }), `${label} envelope saved`)
      }}
    >
      <div className="col-span-2">
        <TextField label="Amount per month" value={amount} onChange={setAmount} money autoFocus />
      </div>
    </FormModal>
  )
}
