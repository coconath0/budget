import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { todayISO } from './dates'

/** Keep in sync with the "desk" variant in index.css. */
export const DESK_QUERY = '(min-width: 1180px) and (min-height: 660px)'

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (notify) => {
      const list = window.matchMedia(query)
      list.addEventListener('change', notify)
      return () => list.removeEventListener('change', notify)
    },
    () => window.matchMedia(query).matches,
  )
}

/** Today's date, kept right if the app stays open past midnight. */
export function useToday() {
  const [today, setToday] = useState(() => todayISO())
  useEffect(() => {
    const refresh = () => setToday(todayISO())
    const timer = setInterval(refresh, 60_000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  return today
}

/** How many fixed-height rows fit in an element, so tables page instead of scrolling. */
export function useRowsThatFit(rowHeight: number, headerHeight: number, fallback = 10) {
  const ref = useRef<HTMLDivElement>(null)
  const isDesk = useMediaQuery(DESK_QUERY)
  const [rows, setRows] = useState(fallback)
  useEffect(() => {
    const element = ref.current
    if (!element || !isDesk) return
    const observer = new ResizeObserver(([entry]) => {
      setRows(Math.max(1, Math.floor((entry.contentRect.height - headerHeight) / rowHeight)))
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [isDesk, rowHeight, headerHeight])
  return { ref, rows: isDesk ? rows : fallback }
}
