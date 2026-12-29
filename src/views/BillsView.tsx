import { Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { PagedTable, RowActions } from '../components/PagedTable'
import { FREQUENCIES, RecurringForm } from '../components/RecurringForm'
import { Empty, Stats } from '../components/ui'
import { payBill } from '../lib/actions'
import { summarize, upcomingBills } from '../lib/budget'
import { formatDate, relativeDay } from '../lib/dates'
import { money } from '../lib/money'
import { useStore } from '../state/store'
import type { Bill } from '../types'

export function BillsView() {
  const { state, today, period, commit } = useStore()
  const [form, setForm] = useState<{ bill?: Bill } | null>(null)
  const s = summarize(state, period, today)
  const add = (
    <button type="button" className="btn-quiet !h-8" onClick={() => setForm({})}>
      <Plus className="size-4" aria-hidden />
      Add bill
    </button>
  )

  return (
    <>
      <Stats
        items={[
          { label: 'Total for this period', value: money(s.billsPaid + s.billsDue), note: period.label },
          { label: 'Paid', value: money(s.billsPaid) },
          { label: 'Still to pay', value: money(s.billsDue) },
        ]}
      />
      <PagedTable
        title="Bills by due date"
        toolbar={state.bills.length > 0 && add}
        rows={upcomingBills(state.bills)}
        empty={<Empty action={add}>Add your rent, utilities and subscriptions to see what’s due next.</Empty>}
        columns={[
          {
            header: 'Bill',
            cell: (bill) => (
              <span className="font-semibold">
                {bill.name}
                {bill.autopay && (
                  <span className="ml-2 rounded bg-canvas px-1.5 py-0.5 text-xs font-medium text-muted">Autopay</span>
                )}
              </span>
            ),
          },
          {
            header: 'Next due',
            cell: (bill) => (
              <span className="whitespace-nowrap">
                {formatDate(bill.nextDate)}
                <span className={`block text-xs md:ml-2 md:inline ${bill.nextDate < today ? 'font-semibold text-truffle' : 'text-muted'}`}>
                  {relativeDay(bill.nextDate, today)}
                </span>
              </span>
            ),
          },
          { header: 'Repeats', cell: (bill) => FREQUENCIES[bill.frequency], className: 'hidden text-muted md:table-cell' },
          {
            header: 'Paid from',
            className: 'hidden text-muted lg:table-cell',
            cell: (bill) => state.accounts.find((a) => a.id === bill.accountId)?.name ?? 'No account',
          },
          { header: 'Amount', align: 'right', cell: (bill) => <span className="font-semibold tabular-nums">{money(bill.amount)}</span> },
          {
            header: 'Actions',
            hideHeader: true,
            align: 'right',
            className: 'w-36',
            cell: (bill) => (
              <RowActions>
                <button type="button" className="btn-small" aria-label={`Mark ${bill.name} paid`} onClick={() => commit((st) => payBill(st, bill.id, today), `${bill.name} marked paid`)}>
                  Mark Paid
                </button>
                <button type="button" className="btn-icon" aria-label={`Edit ${bill.name}`} onClick={() => setForm({ bill })}>
                  <Pencil className="size-4" />
                </button>
              </RowActions>
            ),
          },
        ]}
      />
      {form && <RecurringForm type="bill" item={form.bill} onClose={() => setForm(null)} />}
    </>
  )
}
