import { Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { PagedTable, RowActions } from '../components/PagedTable'
import { SignedAmount, TransactionIcon, transactionKind } from '../components/TransactionBits'
import { Empty, Segmented } from '../components/ui'
import { CATEGORIES, CATEGORY_IDS } from '../data/categories'
import { deleteTransaction } from '../lib/actions'
import { inPeriod, newestFirst } from '../lib/budget'
import { formatDate } from '../lib/dates'
import { useStore } from '../state/store'

export function TransactionsView() {
  const { state, period, query, setQuery, commit, setEntryModal } = useStore()
  // Arriving from a search looks through everything, not just this period.
  const [range, setRange] = useState<'period' | 'all'>(query ? 'all' : 'period')
  const [kind, setKind] = useState('all')

  const needle = query.trim().toLowerCase()
  const accountName = (id: string) => state.accounts.find((a) => a.id === id)?.name ?? 'No account'
  const rows = newestFirst(state).filter(
    (t) =>
      (range === 'all' || inPeriod(t.date, period)) &&
      (kind === 'all' || t.type === kind || (t.type === 'expense' && t.category === kind)) &&
      (!needle ||
        [t.description, transactionKind(t), accountName(t.accountId)].some((text) =>
          text.toLowerCase().includes(needle),
        )),
  )

  return (
    <PagedTable
      resetKey={`${range}-${kind}-${needle}-${period.start}`}
      title={needle ? `Matching "${query.trim()}"` : range === 'all' ? 'All transactions' : period.label}
      rows={rows}
      toolbar={
        <>
          {needle && (
            <button type="button" className="btn-small" onClick={() => setQuery('')}>
              Clear search
            </button>
          )}
          <select aria-label="Type or category" value={kind} onChange={(event) => setKind(event.target.value)} className="field !h-8 !w-44">
            <option value="all">Everything</option>
            <option value="expense">All spending</option>
            <option value="bill">Bills</option>
            <option value="income">Income</option>
            <option value="transfer">Transfers</option>
            <optgroup label="Categories">
              {CATEGORY_IDS.map((id) => (
                <option key={id} value={id}>
                  {CATEGORIES[id].label}
                </option>
              ))}
            </optgroup>
          </select>
          <Segmented
            label="Date range"
            value={range}
            onChange={setRange}
            options={[
              { value: 'period', label: 'This period' },
              { value: 'all', label: 'All time' },
            ]}
          />
        </>
      }
      empty={<Empty>{needle || kind !== 'all' ? 'No transactions match.' : 'Nothing logged for these dates.'}</Empty>}
      columns={[
        {
          header: 'Description',
          cell: (t) => (
            <span className="flex items-center gap-3">
              <TransactionIcon transaction={t} />
              <span className="font-semibold">{t.description}</span>
            </span>
          ),
        },
        { header: 'Category', cell: transactionKind, className: 'hidden md:table-cell' },
        {
          header: 'Account',
          className: 'hidden text-muted lg:table-cell',
          cell: (t) =>
            t.type === 'transfer'
              ? `${accountName(t.accountId)} to ${accountName(t.toAccountId ?? '')}`
              : accountName(t.accountId),
        },
        { header: 'Date', cell: (t) => <span className="whitespace-nowrap">{formatDate(t.date)}</span> },
        { header: 'Amount', align: 'right', cell: (t) => <SignedAmount transaction={t} /> },
        {
          header: 'Actions',
          hideHeader: true,
          align: 'right',
          className: 'w-24',
          cell: (t) => (
            <RowActions>
              <button type="button" className="btn-icon" aria-label={`Edit ${t.description}`} onClick={() => setEntryModal({ kind: 'edit', edit: t })}>
                <Pencil className="size-4" />
              </button>
              <button type="button" className="btn-icon" aria-label={`Delete ${t.description}`} onClick={() => commit((s) => deleteTransaction(s, t.id), `${t.description} deleted`)}>
                <Trash2 className="size-4" />
              </button>
            </RowActions>
          ),
        },
      ]}
    />
  )
}
