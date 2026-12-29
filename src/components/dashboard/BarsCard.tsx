import { useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Rectangle,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { dailySpending, monthlyCashFlow } from '../../lib/budget'
import { formatDay, formatMonth, formatMonthShort } from '../../lib/dates'
import { money, moneyWhole } from '../../lib/money'
import { useStore } from '../../state/store'
import { Empty, Segmented } from '../ui'
import { ChartTip } from './ChartTip'
import { DashCard } from './DashCard'

type Tab = 'cashflow' | 'daily'

const tick = { fill: 'var(--color-muted)', fontSize: 12 }
const grid = <CartesianGrid vertical={false} stroke="var(--color-oat)" strokeOpacity={0.5} />
const yAxis = (
  <YAxis tickFormatter={moneyWhole} tick={tick} tickLine={false} axisLine={false} width={52} tickCount={5} niceTicks="snap125" />
)
const cursor = { fill: 'var(--color-oat)', fillOpacity: 0.25 }
const margin = { top: 8, right: 4, bottom: 0, left: 0 }

export function BarsCard() {
  const [tab, setTab] = useState<Tab>('cashflow')
  return (
    <DashCard
      title={tab === 'cashflow' ? 'Cash flow by month' : 'Spending day by day'}
      className="h-[340px] desk:h-auto"
      action={
        <Segmented
          label="Right card view"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'cashflow', label: 'Cash flow' },
            { value: 'daily', label: 'Day by day' },
          ]}
        />
      }
    >
      {tab === 'cashflow' ? <CashFlowChart /> : <DailyChart />}
    </DashCard>
  )
}

function CashFlowChart() {
  const { state, period, today } = useStore()
  // A pay period can end next month, so the current view stops at this month.
  const data = monthlyCashFlow(state, period.when === 'current' ? today : period.end).map((m) => ({
    ...m,
    label: formatMonthShort(m.month),
    tip: formatMonth(m.month),
  }))
  if (data.every((m) => !m.income && !m.expenses)) {
    return <Empty>Log income and spending to see your monthly cash flow.</Empty>
  }
  return (
    <>
      <div className="flex shrink-0 gap-4 text-xs text-muted">
        <LegendKey color="bg-ink" label="Income" />
        <LegendKey color="bg-truffle" label="Expenses, bills included" />
      </div>
      <div className="relative min-h-0 flex-1">
        <div className="absolute inset-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={margin} barGap={2}>
              {grid}
              <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={false} height={22} />
              {yAxis}
              <Tooltip content={<ChartTip />} cursor={cursor} />
              <Bar name="Income" dataKey="income" fill="var(--color-ink)" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
              <Bar name="Expenses" dataKey="expenses" fill="var(--color-truffle)" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <ChartTable
          caption="Income and expenses by month"
          head={['Month', 'Income', 'Expenses']}
          rows={data.map((m) => [m.tip, money(m.income), money(m.expenses)])}
        />
      </div>
    </>
  )
}

function DailyChart() {
  const { state, period, today } = useStore()
  const { days, average } = dailySpending(state, period, today)
  if (days.every((d) => !d.spent)) return <Empty>No spending logged in this period.</Empty>
  const data = days.map((d) => ({
    ...d,
    label: String(d.day),
    tip: `${formatDay(d.date)}${d.isToday ? ', today' : ''}`,
    fill: d.isToday ? 'var(--color-flame)' : 'var(--color-truffle)',
  }))
  return (
    <>
      <div className="flex shrink-0 gap-4 text-xs text-muted">
        <LegendKey color="bg-truffle" label="Spent" />
        {period.when === 'current' && <LegendKey color="bg-flame" label="Today" />}
        <span className="flex items-center gap-1.5">
          <span className="w-4 border-t-[1.5px] border-dashed border-muted" aria-hidden />
          {money(average)} a day on average
        </span>
      </div>
      <div className="relative min-h-0 flex-1">
        <div className="absolute inset-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={margin}>
              {grid}
              <XAxis dataKey="date" tickFormatter={(date: string) => String(Number(date.slice(8)))} tick={tick} tickLine={false} axisLine={false} height={22} interval={data.length > 16 ? 1 : 0} />
              {yAxis}
              <Tooltip content={<ChartTip />} cursor={cursor} />
              <Bar
                name="Spent"
                dataKey="spent"
                fill="var(--color-truffle)"
                maxBarSize={22}
                isAnimationActive={false}
                shape={(props) => <Rectangle {...props} fill={props.payload.fill} radius={[4, 4, 0, 0]} />}
              />
              <ReferenceLine y={average} stroke="var(--color-muted)" strokeWidth={1.5} strokeDasharray="6 4" />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <ChartTable
          caption="Spending by day"
          head={['Day', 'Spent']}
          rows={data.map((d) => [d.tip, money(d.spent)])}
        />
      </div>
    </>
  )
}

function LegendKey({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`size-2.5 rounded-sm ${color}`} aria-hidden />
      {label}
    </span>
  )
}

/** The same numbers for screen readers. */
function ChartTable({ caption, head, rows }: { caption: string; head: string[]; rows: string[][] }) {
  return (
    <div className="sr-only">
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[0]}>
              {row.map((cell, i) => (
                <td key={head[i]}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
