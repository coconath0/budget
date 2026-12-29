import { X } from 'lucide-react'
import { useEffect } from 'react'
import { useStore } from '../state/store'

export function ToastBar() {
  const { toast, dismissToast } = useStore()
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(dismissToast, 7000)
    return () => clearTimeout(timer)
  }, [toast, dismissToast])
  return (
    <div
      role="status"
      className="on-dark pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-4 lg:pl-[220px]"
    >
      {toast && (
        <div className="pointer-events-auto flex items-center gap-3 rounded-xl bg-abyss py-2 pr-2 pl-4 text-sm text-canvas shadow-xl">
          {toast.message}
          {toast.undo && (
            <button
              type="button"
              onClick={toast.undo}
              className="rounded-md px-2 py-1 font-semibold text-flame hover:bg-ink"
            >
              Undo
            </button>
          )}
          <button
            type="button"
            aria-label="Dismiss"
            onClick={dismissToast}
            className="rounded-md p-1.5 text-canvas/70 hover:bg-ink hover:text-canvas"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}
    </div>
  )
}
