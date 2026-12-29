import { payBill } from '../../lib/actions'
import { goalSaved, newestFirst, upcomingBills } from '../../lib/budget'
import { formatDay, relativeDay } from '../../lib/dates'
import { useMediaQuery } from '../../lib/hooks'
import { money, moneyWhole } from '../../lib/money'
import { useStore } from '../../state/store'
import { SignedAmount, TransactionIcon } from '../TransactionBits'
import { Empty, Progress } from '../ui'
import { DashCard, ViewAll } from './DashCard'

const ROW = 'flex h-11 items-center gap-3 border-t border-oat/40 text-sm first:border-0'

/** Three short lists: 3 rows each, or 4 when the window is tall enough. */
export function BottomStrip() {
  const { state, today, commit, setView } = useStore()
  const count = useMediaQuery('(min-height: 840px)') ? 4 : 3
  const bills = upcomingBills(state.bills).slice(0, count)
  const recent = newestFirst(state).slice(0, count)
  const goals = state.goals.slice(0, count)

  return (
    <div className="grid shrink-0 grid-cols-1 gap-3 md:grid-cols-3">
      <DashCard
        title="Upcoming bills"
        action={<ViewAll label="View all bills" onClick={() => setView('bills')} />}
      >
        {bills.length === 0 && <Empty>No bills yet.</Empty>}
        <ul>
          {bills.map((bill) => (
            <li key={bill.id} className={ROW}>
              <div className="mr-auto min-w-0">
                <p className="truncate leading-tight font-semibold">{bill.name}</p>
                <p className={`truncate text-xs ${bill.nextDate < today ? 'font-semibold text-truffle' : 'text-muted'}`}>
                  {formatDay(bill.nextDate)}, {relativeDay(bill.nextDate, today)}
                </p>
              </div>
              <span className="font-semibold tabular-nums">{money(bill.amount)}</span>
              <button
                type="button"
                className="btn-small"
                aria-label={`Mark ${bill.name} paid`}
                onClick={() => commit((s) => payBill(s, bill.id, today), `${bill.name} marked paid`)}
              >
                Mark Paid
              </button>
            </li>
          ))}
        </ul>
      </DashCard>

      <DashCard
        title="Recent transactions"
        action={<ViewAll label="View all transactions" onClick={() => setView('transactions')} />}
      >
        {recent.length === 0 && <Empty>Nothing logged yet.</Empty>}
        <ul>
          {recent.map((t) => (
            <li key={t.id} className={ROW}>
              <TransactionIcon transaction={t} />
              <span className="mr-auto min-w-0 truncate font-semibold">{t.description}</span>
              <span className="shrink-0 text-xs text-muted">{formatDay(t.date)}</span>
              <SignedAmount transaction={t} />
            </li>
          ))}
        </ul>
      </DashCard>

      <DashCard
        title="Goals and sinking funds"
        action={<ViewAll label="View all goals and funds" onClick={() => setView('goals')} />}
      >
        {goals.length === 0 && <Empty>No goals yet.</Empty>}
        <ul>
          {goals.map((goal) => {
            const saved = goalSaved(state, goal)
            return (
              <li key={goal.id} className={`${ROW} !flex-col !items-stretch justify-center !gap-1.5`}>
                <div className="flex items-baseline justify-between gap-2 leading-tight">
                  <span className="truncate font-semibold">{goal.name}</span>
                  <span className="shrink-0 text-xs text-muted tabular-nums">
                    <span className="text-sm font-semibold text-ink">{moneyWhole(saved)}</span> of{' '}
                    {moneyWhole(goal.target)}
                  </span>
                </div>
                <Progress value={saved} max={goal.target} label={`${goal.name} progress`} />
              </li>
            )
          })}
        </ul>
      </DashCard>
    </div>
  )
}
