import type { ComponentType } from 'react'
import { EntryForm } from './components/EntryForm'
import { Sidebar } from './components/Sidebar'
import { ToastBar } from './components/ToastBar'
import { TopBar } from './components/TopBar'
import { useStore } from './state/store'
import type { View } from './types'
import { AccountsView } from './views/AccountsView'
import { BillsView } from './views/BillsView'
import { BudgetView } from './views/BudgetView'
import { DashboardView } from './views/DashboardView'
import { GoalsView } from './views/GoalsView'
import { IncomeView } from './views/IncomeView'
import { TransactionsView } from './views/TransactionsView'

const VIEWS: Record<View, ComponentType> = {
  dashboard: DashboardView,
  transactions: TransactionsView,
  bills: BillsView,
  income: IncomeView,
  budget: BudgetView,
  goals: GoalsView,
  accounts: AccountsView,
}

export default function App() {
  const { view, entryModal } = useStore()
  const Current = VIEWS[view]
  return (
    <div className="flex min-h-screen w-full flex-col lg:flex-row desk:h-screen desk:w-screen desk:overflow-hidden">
      <Sidebar />
      <main className="flex min-w-0 flex-1 flex-col gap-3 p-4 desk:min-h-0 desk:px-5">
        <TopBar />
        <Current />
      </main>
      {entryModal && <EntryForm modal={entryModal} />}
      <ToastBar />
    </div>
  )
}
