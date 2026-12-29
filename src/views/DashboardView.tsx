import { BarsCard } from '../components/dashboard/BarsCard'
import { BottomStrip } from '../components/dashboard/BottomStrip'
import { KpiRow } from '../components/dashboard/KpiRow'
import { SafeToSpendCard } from '../components/dashboard/SafeToSpendCard'

export function DashboardView() {
  return (
    <div className="flex flex-col gap-3 desk:grid desk:min-h-0 desk:flex-1 desk:grid-cols-[minmax(0,1fr)] desk:grid-rows-[auto_minmax(0,1fr)_auto]">
      <KpiRow />
      <div className="grid min-h-0 gap-3 lg:grid-cols-2">
        <SafeToSpendCard />
        <BarsCard />
      </div>
      <BottomStrip />
    </div>
  )
}
