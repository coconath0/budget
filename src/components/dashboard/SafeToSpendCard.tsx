import { useState } from 'react'
import { Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { CATEGORIES, CATEGORY_IDS } from '../../data/categories'
import { spentByCategory, summarize, type Summary } from '../../lib/budget'
import { money, moneyWhole } from '../../lib/money'
import { useStore } from '../../state/store'
import { Empty, Segmented } from '../ui'
import { ChartTip } from './ChartTip'
import { DashCard } from './DashCard'

type Tab = 'breakdown' | 'where'

export function SafeToSpendCard() {
  const { state, period, today } = useStore()
  const [tab, setTab] = useState<Tab>('breakdown')
  return (
    <DashCard
      title={tab === 'breakdown' ? 'Safe to spend breakdown' : 'Where it went'}
      className="h-[340px] desk:h-auto"
      action={
        <Segmented
          label="Left card view"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'breakdown', label: 'Breakdown' },
            { value: 'where', label: 'Where it went' },
          ]}
        />
      }
    >
      {tab === 'breakdown' ? (
        <Breakdown summary={summarize(state, period, today)} />
      ) : (
        <WhereItWent />
      )}
    </DashCard>
  )
}

/** Each bar starts where the one above it stopped, ending at what's left. */
function Breakdown({ summary: s }: { summary: Summary }) {
  const income = s.incomeReceived + s.incomeExpected
  const outflows = [
    { label: 'Bills', amount: s.billsPaid + s.billsDue, color: 'bg-truffle', note: s.billsDue ? `${moneyWhole(s.billsDue)} still to pay` : '' },
    { label: 'Envelopes', amount: s.envelopesLeft, color: 'bg-steel', note: s.envelopesLeft ? 'not used yet' : '' },
    { label: 'Goals', amount: s.goals, color: 'bg-steel', note: '' },
    { label: 'Spent', amount: s.spent, color: 'bg-truffle', note: '' },
  ]
  let remaining = income
  const steps = outflows.map((row) => {
    const top = Math.max(0, remaining)
    remaining -= row.amount
    return { ...row, sign: row.amount ? '−' : '', from: Math.max(0, remaining), to: top }
  })
  const rows = [
    { label: 'Income', amount: income, sign: '', color: 'bg-ink', note: s.incomeExpected ? `${moneyWhole(s.incomeExpected)} still to come` : '', from: 0, to: income },
    ...steps,
  ]
  const percent = (value: number) => (income > 0 ? (value / income) * 100 : 0)

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ul className="flex min-h-0 flex-1 flex-col">
        {rows.map((row) => (
          <li
            key={row.label}
            className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_6rem] sm:grid-cols-[minmax(0,11.5rem)_minmax(0,1fr)_6rem] items-center gap-3 text-sm"
          >
            <span className="truncate">
              {row.label}
              {row.note && <span className="ml-1.5 text-xs text-muted">{row.note}</span>}
            </span>
            <span className="relative hidden h-2/5 sm:block max-h-5 min-h-2.5" aria-hidden>
              <span
                className={`absolute inset-y-0 rounded-sm ${row.color}`}
                style={{
                  left: `${percent(row.from)}%`,
                  width: `${percent(row.to - row.from)}%`,
                }}
              />
            </span>
            <span className="text-right font-semibold tabular-nums">
              {row.sign}
              {money(row.amount)}
            </span>
          </li>
        ))}
      </ul>
      <div className="grid shrink-0 grid-cols-[minmax(0,1fr)_6rem] sm:grid-cols-[minmax(0,11.5rem)_minmax(0,1fr)_6rem] items-center gap-3 border-t border-oat pt-2 text-sm font-bold">
        <span>Safe to spend</span>
        <span className="relative hidden h-3 sm:block" aria-hidden>
          <span
            className="absolute inset-y-0 left-0 rounded-sm bg-flame"
            style={{ width: `${percent(Math.max(0, s.safeToSpend))}%` }}
          />
        </span>
        <span className={`text-right tabular-nums ${s.safeToSpend < 0 ? 'text-truffle' : ''}`}>
          {money(s.safeToSpend)}
        </span>
      </div>
    </div>
  )
}

function WhereItWent() {
  const { state, period } = useStore()
  const totals = spentByCategory(state, period)
  const spent = CATEGORY_IDS.reduce((sum, id) => sum + totals[id], 0)
  if (!spent) return <Empty>No spending logged in this period.</Empty>

  const named = CATEGORY_IDS.filter((id) => CATEGORIES[id].color)
  const other = CATEGORY_IDS.filter((id) => !CATEGORIES[id].color)
  const slices = [
    ...named.map((id) => ({
      name: CATEGORIES[id].label,
      value: totals[id],
      fill: CATEGORIES[id].color!,
    })),
    {
      name: 'Everything else',
      value: other.reduce((sum, id) => sum + totals[id], 0),
      fill: 'var(--color-oat)',
    },
  ].filter((slice) => slice.value > 0)

  return (
    <div className="flex min-h-0 flex-1 items-center gap-5">
      <div className="relative h-full min-h-0 w-[44%]">
        <div className="absolute inset-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart accessibilityLayer={false}>
              <Pie
                data={slices}
                dataKey="value"
                nameKey="name"
                innerRadius="66%"
                outerRadius="96%"
                startAngle={90}
                endAngle={-270}
                stroke="var(--color-card)"
                strokeWidth={2}
                isAnimationActive={false}
              />
              <Tooltip content={<ChartTip />} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-bold">{moneyWhole(spent)}</span>
          <span className="text-xs text-muted">spent</span>
        </div>
      </div>
      <div className="min-w-0 flex-1">
        <ul className="space-y-1.5">
          {slices.map((slice) => (
            <li key={slice.name} className="flex items-center gap-2.5 text-sm">
              <span className="size-2.5 shrink-0 rounded-sm" style={{ background: slice.fill }} aria-hidden />
              <span className="mr-auto truncate">{slice.name}</span>
              <span className="font-semibold tabular-nums">{money(slice.value)}</span>
              <span className="w-9 text-right text-xs text-muted tabular-nums">
                {Math.round((slice.value / spent) * 100)}%
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-2.5 text-xs text-muted">Everyday spending. Bills aren’t included.</p>
      </div>
    </div>
  )
}
