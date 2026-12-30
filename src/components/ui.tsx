import { useId, type ReactNode } from 'react'

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="flex shrink-0 rounded-lg bg-oat/45 p-0.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={`h-7 rounded-md px-2.5 text-xs font-semibold whitespace-nowrap transition-colors ${
            value === option.value ? 'bg-ink text-card' : 'text-ink hover:bg-card/60'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export function Switch({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-10 shrink-0 rounded-full transition-colors ${checked ? 'bg-ink' : 'bg-oat'}`}
    >
      <span
        className={`absolute top-1 left-1 size-4 rounded-full transition-transform ${
          checked ? 'translate-x-4 bg-flame' : 'bg-card'
        }`}
      />
    </button>
  )
}

export function Progress({
  value,
  max,
  label,
  over = false,
}: {
  value: number
  max: number
  label: string
  over?: boolean
}) {
  const percent = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(percent)}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-1.5 w-full overflow-hidden rounded-full bg-oat/60"
    >
      <div
        className={`h-full rounded-full ${over ? 'bg-truffle' : 'bg-ink'}`}
        style={{ width: `${percent}%` }}
      />
    </div>
  )
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string
  hint?: string
  children: (id: string) => ReactNode
}) {
  const id = useId()
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1 block text-xs font-semibold text-ink">
        {label}
      </label>
      {children(id)}
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  )
}

export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex h-full min-h-24 flex-col items-center justify-center gap-3 px-4 text-center text-sm text-muted">
      <p>{children}</p>
      {action}
    </div>
  )
}

/** The row of figures at the top of each view. */
export function Stats({ items }: { items: { label: string; value: string; note?: string }[] }) {
  return (
    <dl className="grid shrink-0 grid-cols-1 gap-3 sm:grid-cols-3">
      {items.map((item) => (
        <div key={item.label} className="card px-4 py-3">
          <dt className="text-xs font-semibold text-muted">{item.label}</dt>
          <dd className="mt-0.5 text-xl font-bold">{item.value}</dd>
          {item.note && <dd className="truncate text-xs text-muted">{item.note}</dd>}
        </div>
      ))}
    </dl>
  )
}
