import {
  ArrowLeftRight,
  CalendarClock,
  ChartColumnBig,
  Download,
  Eraser,
  Landmark,
  LayoutDashboard,
  Mail,
  Sprout,
  Target,
  Upload,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { useRef, useState } from 'react'
import { emptyState, sampleState } from '../data/seed'
import { formatDate } from '../lib/dates'
import { parseBackup, serializeBackup } from '../lib/storage'
import { useStore } from '../state/store'
import type { AppState, View } from '../types'
import { ConfirmModal } from './Modal'

export const NAV: { view: View; label: string; icon: LucideIcon }[] = [
  { view: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { view: 'transactions', label: 'Transactions', icon: ArrowLeftRight },
  { view: 'bills', label: 'Bills', icon: CalendarClock },
  { view: 'income', label: 'Income', icon: Wallet },
  { view: 'budget', label: 'Envelopes', icon: Mail },
  { view: 'goals', label: 'Goals & funds', icon: Target },
  { view: 'accounts', label: 'Accounts', icon: Landmark },
]

type Pending = { kind: 'fresh' } | { kind: 'restore'; state: AppState; fileName: string }

export function Sidebar() {
  const { state, today, view, setView, setQuery, commit, notify } = useStore()
  const [pending, setPending] = useState<Pending | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const isEmpty = [
    state.transactions,
    state.bills,
    state.income,
    state.goals,
    state.accounts,
  ].every((list) => list.length === 0)

  function backup() {
    const url = URL.createObjectURL(
      new Blob([serializeBackup(state)], { type: 'application/json' }),
    )
    const link = document.createElement('a')
    link.href = url
    link.download = `budget-backup-${today}.json`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    notify('Backup downloaded')
  }

  async function chooseFile(file: File | undefined) {
    if (!file) return
    try {
      setPending({ kind: 'restore', state: parseBackup(await file.text()), fileName: file.name })
    } catch (error) {
      notify(error instanceof Error ? error.message : "That file couldn't be read.")
    }
  }

  const tools = [
    isEmpty
      ? {
          label: 'Load sample',
          icon: Sprout,
          onClick: () => commit(() => sampleState(today), 'Sample data loaded'),
        }
      : { label: 'Start fresh', icon: Eraser, onClick: () => setPending({ kind: 'fresh' }) },
    { label: 'Backup', icon: Download, onClick: backup },
    { label: 'Restore', icon: Upload, onClick: () => fileInput.current?.click() },
  ]

  return (
    <aside className="on-dark flex shrink-0 flex-col bg-abyss text-canvas lg:sticky lg:top-0 lg:h-screen lg:w-[220px]">
      <div className="flex h-14 shrink-0 items-center gap-2.5 px-5 text-lg font-bold lg:h-[72px]">
        <ChartColumnBig className="size-5 text-flame" aria-hidden />
        Budget
      </div>

      <nav aria-label="Main" className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:pb-0">
        {NAV.map(({ view: target, label, icon: Icon }) => {
          const active = view === target
          return (
            <button
              key={target}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => {
                setQuery('')
                setView(target)
              }}
              className={`flex h-9 shrink-0 items-center gap-3 rounded-lg px-3 text-sm whitespace-nowrap transition-colors ${
                active
                  ? 'bg-flame font-semibold text-abyss'
                  : 'text-canvas/80 hover:bg-ink hover:text-canvas'
              }`}
            >
              <Icon className="size-[18px]" aria-hidden />
              {label}
            </button>
          )
        })}
      </nav>

      <div className="flex gap-1 border-t border-ink px-3 py-2 lg:mt-auto lg:flex-col lg:py-3">
        {tools.map(({ label, icon: Icon, onClick }) => (
          <button
            key={label}
            type="button"
            onClick={onClick}
            className="flex h-8 items-center gap-3 rounded-lg px-3 text-[13px] text-canvas/70 transition-colors hover:bg-ink hover:text-canvas"
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </button>
        ))}
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          aria-label="Backup file to restore"
          className="hidden"
          onChange={(event) => {
            void chooseFile(event.target.files?.[0])
            event.target.value = ''
          }}
        />
      </div>

      {pending?.kind === 'fresh' && (
        <ConfirmModal
          title="Start fresh?"
          body="This clears every account, transaction, bill, paycheck and goal, and sets your envelopes to zero. Download a backup first if you might want any of it later."
          confirmLabel="Clear everything"
          danger
          onClose={() => setPending(null)}
          onConfirm={() =>
            commit((s) => ({ ...emptyState(today), presets: s.presets }), 'Everything cleared')
          }
        />
      )}
      {pending?.kind === 'restore' && (
        <ConfirmModal
          title="Restore this backup?"
          body={`${pending.fileName} has ${pending.state.transactions.length} transactions${lastEntry(pending.state)}. It will replace everything in the app now.`}
          confirmLabel="Restore backup"
          onClose={() => setPending(null)}
          onConfirm={() => commit(() => pending.state, 'Backup restored')}
        />
      )}
    </aside>
  )
}

function lastEntry(state: AppState) {
  const last = state.transactions.reduce((latest, t) => (t.date > latest ? t.date : latest), '')
  return last ? `, the latest from ${formatDate(last)}` : ''
}
