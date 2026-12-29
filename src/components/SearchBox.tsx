import { Search } from 'lucide-react'
import { useState } from 'react'
import { newestFirst } from '../lib/budget'
import { formatDay } from '../lib/dates'
import { money } from '../lib/money'
import { useStore } from '../state/store'
import type { View } from '../types'

interface Result {
  id: string
  label: string
  detail: string
  view: View
}

const LIMIT = 6

export function SearchBox() {
  const { state, query, setQuery, view, setView } = useStore()
  const [open, setOpen] = useState(false)
  const needle = query.trim().toLowerCase()

  const matches = (name: string) => name.toLowerCase().includes(needle)
  const results: Result[] =
    open && needle
      ? [
          ...state.bills.filter((b) => matches(b.name)).map((b) => ({ id: b.id, label: b.name, detail: `Bill, due ${formatDay(b.nextDate)}`, view: 'bills' as const })),
          ...state.goals.filter((g) => matches(g.name)).map((g) => ({ id: g.id, label: g.name, detail: g.kind === 'goal' ? 'Goal' : 'Sinking fund', view: 'goals' as const })),
          ...state.accounts.filter((a) => matches(a.name)).map((a) => ({ id: a.id, label: a.name, detail: 'Account', view: 'accounts' as const })),
          ...newestFirst(state).filter((t) => matches(t.description)).map((t) => ({ id: t.id, label: t.description, detail: `${formatDay(t.date)}, ${money(t.amount)}`, view: 'transactions' as const })),
        ].slice(0, LIMIT)
      : []

  function go(target: View) {
    // Transactions keeps the search as its filter. Other views show their full list.
    if (target !== 'transactions') setQuery('')
    setView(target)
    setOpen(false)
  }

  return (
    <div
      role="search"
      className="relative w-full sm:w-56"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') setOpen(false)
      }}
    >
      <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted" aria-hidden />
      <input
        type="search"
        aria-label="Search"
        placeholder="Search"
        value={query}
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          setQuery(event.target.value)
          setOpen(true)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && needle) go('transactions')
        }}
        className="field pl-9"
      />
      {open && needle && view !== 'transactions' && (
        <div className="absolute top-11 right-0 z-30 w-80 max-w-full rounded-xl border border-oat bg-card p-1.5 shadow-xl sm:max-w-none">
          {results.map((result) => (
            <button
              key={`${result.view}-${result.id}`}
              type="button"
              onClick={() => go(result.view)}
              className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-canvas"
            >
              <span className="truncate font-semibold">{result.label}</span>
              <span className="shrink-0 text-xs text-muted">{result.detail}</span>
            </button>
          ))}
          {results.length === 0 && (
            <p className="px-3 py-2 text-sm text-muted">Nothing matches "{query.trim()}".</p>
          )}
        </div>
      )}
    </div>
  )
}
