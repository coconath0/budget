import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { sampleState } from '../data/seed'
import { getPeriod, type Period } from '../lib/budget'
import { todayISO } from '../lib/dates'
import { useToday } from '../lib/hooks'
import { STORAGE_KEY, UNREADABLE_KEY, validateState } from '../lib/storage'
import type { AppState, ISODate, Settings, Transaction, View } from '../types'

export interface Toast {
  id: number
  message: string
  undo?: () => void
}

export type EntryModal =
  | { kind: 'expense' | 'income'; edit?: undefined }
  | { kind: 'edit'; edit: Transaction }

interface Store {
  state: AppState
  today: ISODate
  period: Period
  /** Applies a change. With a message, shows a toast with Undo. */
  commit: (update: (state: AppState) => AppState, message?: string) => void
  toast: Toast | null
  notify: (message: string) => void
  dismissToast: () => void
  movePeriod: (step: number) => void
  resetPeriod: () => void
  setSettings: (settings: Partial<Settings>) => void
  view: View
  setView: (view: View) => void
  /** Search text shared by the top bar and the Transactions view. */
  query: string
  setQuery: (query: string) => void
  entryModal: EntryModal | null
  setEntryModal: (modal: EntryModal | null) => void
}

const StoreContext = createContext<Store | null>(null)

function read(raw: string): AppState | null {
  try {
    return validateState(JSON.parse(raw))
  } catch {
    return null
  }
}

function load(): { state: AppState; warning?: string } {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (raw === null) return { state: sampleState(todayISO()) }
  const saved = read(raw)
  if (saved) return { state: saved }
  // Keep a copy rather than overwriting data that might be recoverable.
  localStorage.setItem(UNREADABLE_KEY, raw)
  return {
    state: sampleState(todayISO()),
    warning: "Your saved data couldn't be read, so sample data is showing. A copy was kept.",
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [initial] = useState(load)
  const [state, setState] = useState(initial.state)
  const [toast, setToast] = useState<Toast | null>(
    initial.warning ? { id: 0, message: initial.warning } : null,
  )
  const [offset, setOffset] = useState(0)
  const [view, setView] = useState<View>('dashboard')
  const [query, setQuery] = useState('')
  const [entryModal, setEntryModal] = useState<EntryModal | null>(null)
  const today = useToday()
  const latest = useRef(state)
  const toastId = useRef(1)

  const replace = useCallback((next: AppState) => {
    latest.current = next
    setState(next)
  }, [])

  const notify = useCallback(
    (message: string) => setToast({ id: toastId.current++, message }),
    [],
  )
  const dismissToast = useCallback(() => setToast(null), [])

  const commit = useCallback<Store['commit']>(
    (update, message) => {
      const before = latest.current
      replace(update(before))
      setToast(
        message
          ? {
              id: toastId.current++,
              message,
              undo: () => {
                replace(before)
                setToast(null)
              },
            }
          : null,
      )
    },
    [replace],
  )

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      notify("Changes couldn't be saved in this browser. Use Backup to keep a copy.")
    }
  }, [state, notify])

  // Follow changes made in another tab, so two tabs don't overwrite each other.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY || !event.newValue) return
      const next = read(event.newValue)
      if (!next) return
      replace(next)
      setToast(null)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [replace])

  const period = useMemo(
    () => getPeriod(state.settings, today, offset),
    [state.settings, today, offset],
  )

  const store: Store = {
    state,
    today,
    period,
    commit,
    toast,
    notify,
    dismissToast,
    movePeriod: (step) => setOffset((o) => o + step),
    resetPeriod: () => setOffset(0),
    setSettings: (settings) => {
      setOffset(0)
      commit((s) => ({ ...s, settings: { ...s.settings, ...settings } }))
    },
    view,
    setView,
    query,
    setQuery,
    entryModal,
    setEntryModal,
  }
  return <StoreContext value={store}>{children}</StoreContext>
}

export function useStore() {
  const store = useContext(StoreContext)
  if (!store) throw new Error('useStore must be used inside StoreProvider')
  return store
}
