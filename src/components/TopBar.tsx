import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useStore } from '../state/store'
import { NAV } from './Sidebar'
import { SearchBox } from './SearchBox'
import { Segmented } from './ui'

export function TopBar() {
  const { view, state, period, movePeriod, resetPeriod, setSettings, setEntryModal } = useStore()
  return (
    <header className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 desk:h-11 desk:flex-nowrap">
      <h1 className="mr-auto text-2xl font-bold tracking-tight whitespace-nowrap">
        {NAV.find((item) => item.view === view)?.label}
      </h1>
      <Segmented
        label="Period length"
        value={state.settings.periodMode}
        onChange={(periodMode) => setSettings({ periodMode })}
        options={[
          { value: 'pay', label: 'Pay period' },
          { value: 'month', label: 'Month' },
        ]}
      />
      <div className="flex items-center">
        <button type="button" className="btn-icon" aria-label="Previous period" onClick={() => movePeriod(-1)}>
          <ChevronLeft className="size-4" />
        </button>
        <button
          type="button"
          onClick={resetPeriod}
          title="Back to the current period"
          className="h-8 min-w-36 rounded-lg px-1 text-center text-sm font-semibold hover:bg-card"
        >
          {period.label}
        </button>
        <button type="button" className="btn-icon" aria-label="Next period" onClick={() => movePeriod(1)}>
          <ChevronRight className="size-4" />
        </button>
      </div>
      <SearchBox />
      <button type="button" className="btn-primary w-full sm:w-auto" onClick={() => setEntryModal({ kind: 'expense' })}>
        <Plus className="size-4" aria-hidden />
        Log Spend
      </button>
    </header>
  )
}
