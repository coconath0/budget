import { CalendarCog, Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { FormModal, SelectField } from '../components/FormModal'
import { PagedTable, RowActions } from '../components/PagedTable'
import { FREQUENCIES, RecurringForm } from '../components/RecurringForm'
import { Empty, Field, Stats } from '../components/ui'
import { receiveIncome } from '../lib/actions'
import { summarize } from '../lib/budget'
import { formatDate, relativeDay } from '../lib/dates'
import { money } from '../lib/money'
import { useStore } from '../state/store'
import type { IncomeSource, Settings } from '../types'

export function IncomeView() {
  const { state, today, period, commit, setEntryModal } = useStore()
  const [form, setForm] = useState<{ source?: IncomeSource } | null>(null)
  const [periodForm, setPeriodForm] = useState(false)
  const s = summarize(state, period, today)
  const add = (
    <button type="button" className="btn-quiet !h-8" onClick={() => setForm({})}>
      <Plus className="size-4" aria-hidden />
      Add regular income
    </button>
  )

  return (
    <>
      <Stats
        items={[
          { label: 'Income for this period', value: money(s.incomeReceived + s.incomeExpected), note: period.label },
          { label: 'Received', value: money(s.incomeReceived) },
          { label: 'Still to come', value: money(s.incomeExpected) },
        ]}
      />
      <PagedTable
        title="Paydays"
        toolbar={
          <>
            <button type="button" className="btn-quiet !h-8" onClick={() => setPeriodForm(true)}>
              <CalendarCog className="size-4" aria-hidden />
              Set pay period
            </button>
            <button type="button" className="btn-quiet !h-8" onClick={() => setEntryModal({ kind: 'income' })}>
              Log one-off income
            </button>
            {state.income.length > 0 && add}
          </>
        }
        rows={[...state.income].sort((a, b) => a.nextDate.localeCompare(b.nextDate))}
        empty={<Empty action={add}>Add your paycheck to see what’s safe to spend.</Empty>}
        columns={[
          { header: 'Source', cell: (source) => <span className="font-semibold">{source.name}</span> },
          {
            header: 'Next payday',
            cell: (source) => (
              <span className="whitespace-nowrap">
                {formatDate(source.nextDate)}
                <span className="block text-xs text-muted md:ml-2 md:inline">
                  {source.nextDate < today ? 'not marked received' : relativeDay(source.nextDate, today)}
                </span>
              </span>
            ),
          },
          { header: 'Repeats', cell: (source) => FREQUENCIES[source.frequency], className: 'hidden text-muted md:table-cell' },
          {
            header: 'Paid into',
            className: 'hidden text-muted lg:table-cell',
            cell: (source) => state.accounts.find((a) => a.id === source.accountId)?.name ?? 'No account',
          },
          { header: 'Amount', align: 'right', cell: (source) => <span className="font-semibold tabular-nums">{money(source.amount)}</span> },
          {
            header: 'Actions',
            hideHeader: true,
            align: 'right',
            className: 'w-44',
            cell: (source) => (
              <RowActions>
                <button type="button" className="btn-small" aria-label={`Mark ${source.name} received`} onClick={() => commit((st) => receiveIncome(st, source.id, today), `${source.name} received`)}>
                  Mark received
                </button>
                <button type="button" className="btn-icon" aria-label={`Edit ${source.name}`} onClick={() => setForm({ source })}>
                  <Pencil className="size-4" />
                </button>
              </RowActions>
            ),
          },
        ]}
      />
      {form && <RecurringForm type="income" item={form.source} onClose={() => setForm(null)} />}
      {periodForm && <PayPeriodForm onClose={() => setPeriodForm(false)} />}
    </>
  )
}

function PayPeriodForm({ onClose }: { onClose: () => void }) {
  const { state, setSettings } = useStore()
  const [payAnchor, setPayAnchor] = useState(state.settings.payAnchor)
  const [length, setLength] = useState(String(state.settings.payLength) as '7' | '14' | '28')
  return (
    <FormModal
      title="Set pay period"
      onSubmit={() => setSettings({ payAnchor, payLength: Number(length) as Settings['payLength'], periodMode: 'pay' })}
      onClose={onClose}
    >
      <Field label="A day you were paid" hint="Pay periods start on this day.">
        {(id) => (
          <input id={id} type="date" value={payAnchor} onChange={(event) => event.target.value && setPayAnchor(event.target.value)} className="field" />
        )}
      </Field>
      <SelectField label="Paid every" value={length} onChange={setLength} options={{ '7': 'Week', '14': '2 weeks', '28': '4 weeks' }} />
      <p className="col-span-2 text-xs text-muted">Paid once or twice a month? Use the Month view at the top instead.</p>
    </FormModal>
  )
}
