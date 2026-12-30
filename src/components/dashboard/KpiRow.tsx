import { netWorth, summarize, upcomingBills } from '../../lib/budget'
import { diffDays, formatDay, relativeDay } from '../../lib/dates'
import { money } from '../../lib/money'
import { useStore } from '../../state/store'

function Kpi({
  label,
  value,
  note,
  lead = false,
  alert = false,
}: {
  label: string
  value: string
  note: string
  lead?: boolean
  alert?: boolean
}) {
  return (
    <div
      className={`flex min-w-0 flex-col justify-center rounded-xl px-4 py-3 ${
        lead ? 'bg-ink text-canvas' : 'border border-oat/60 bg-card'
      }`}
    >
      <p className={`text-xs font-semibold ${lead ? 'text-canvas/80' : 'text-muted'}`}>{label}</p>
      <p
        className={`truncate text-2xl leading-tight font-bold tracking-tight ${
          lead ? 'text-flame' : alert ? 'text-truffle' : ''
        }`}
      >
        {value}
      </p>
      <p className={`truncate text-xs ${lead ? 'text-canvas/80' : 'text-muted'}`}>{note}</p>
    </div>
  )
}

export function KpiRow() {
  const { state, period, today } = useStore()
  const s = summarize(state, period, today)
  const worth = netWorth(state.accounts)
  const bill = upcomingBills(state.bills)[0]
  const dayCount = `${s.daysLeft} ${s.daysLeft === 1 ? 'day' : 'days'}`

  const safeNote =
    period.when === 'past'
      ? 'left over when this period ended'
      : s.safeToSpend < 0
        ? 'over plan for this period'
        : s.checkingShort
          ? `checking is ${money(s.checkingShort)} short of this`
        : period.when === 'future'
          ? `${money(s.perDay)} a day for ${dayCount}`
          : `${money(s.perDay)} a day, ${dayCount} left`

  return (
    <div className="grid shrink-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4 desk:h-[92px] desk:grid-cols-4">
      <Kpi lead label="Safe to spend" value={money(s.safeToSpend)} note={safeNote} />
      <Kpi
        label="Cash flow"
        value={`${s.cashFlow > 0 ? '+' : ''}${money(s.cashFlow)}`}
        note={`${money(s.incomeReceived)} in, ${money(s.billsPaid + s.spent)} out`}
        alert={s.cashFlow < 0}
      />
      {bill ? (
        <Kpi
          label={`Next priority bill: ${bill.name}`}
          value={money(bill.amount)}
          note={`Due ${formatDay(bill.nextDate)}, ${relativeDay(bill.nextDate, today)}`}
          alert={diffDays(today, bill.nextDate) <= 3}
        />
      ) : (
        <Kpi label="Next priority bill" value="None" note="Add bills to see what’s due" />
      )}
      <Kpi
        label="Net worth"
        value={money(worth.total)}
        note={`${money(worth.assets)} owned, ${money(worth.debts)} owed`}
      />
    </div>
  )
}
