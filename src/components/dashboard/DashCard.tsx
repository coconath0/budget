import type { ReactNode } from 'react'

export function DashCard({
  title,
  action,
  children,
  className = '',
}: {
  title: string
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section
      aria-label={title}
      className={`card flex min-h-0 min-w-0 flex-col overflow-hidden px-4 pt-3 pb-3 ${className}`}
    >
      <div className="mb-1.5 flex min-h-7 shrink-0 items-center justify-between gap-3">
        <h2 className="text-sm font-bold desk:truncate">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

export function ViewAll({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="shrink-0 rounded text-xs font-semibold text-muted underline underline-offset-2 hover:text-ink"
    >
      View all
    </button>
  )
}
