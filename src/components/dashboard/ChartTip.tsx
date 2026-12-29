import { money } from '../../lib/money'

interface Entry {
  name?: string | number
  value?: unknown
  color?: string
  payload?: { fill?: string; tip?: string }
}

/** Shared chart tooltip. Recharts passes in `active` and `payload`. */
export function ChartTip({ active, payload }: { active?: boolean; payload?: Entry[] }) {
  if (!active || !payload?.length) return null
  const title = payload[0].payload?.tip
  return (
    <div className="rounded-lg bg-abyss px-3 py-2 text-xs text-canvas shadow-lg">
      {title && <p className="mb-1 font-semibold">{title}</p>}
      {payload.map((entry) => (
        <p key={String(entry.name)} className="flex items-center gap-2">
          <span
            className="size-2 rounded-sm ring-1 ring-canvas/50"
            style={{ background: entry.payload?.fill ?? entry.color }}
          />
          <span className="mr-3">{entry.name}</span>
          <span className="ml-auto font-semibold tabular-nums">{money(Number(entry.value))}</span>
        </p>
      ))}
    </div>
  )
}
