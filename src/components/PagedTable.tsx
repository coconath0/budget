import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useRowsThatFit } from '../lib/hooks'

export interface Column<T> {
  header: string
  cell: (row: T) => ReactNode
  align?: 'right'
  /** Extra classes for the column, e.g. a width or "hidden md:table-cell". */
  className?: string
  hideHeader?: boolean
}

const HEADER = 36

/** Shows as many rows as fit and pages through the rest, so it never scrolls. */
export function PagedTable<T extends { id: string }>({
  title,
  toolbar,
  columns,
  rows,
  empty,
  rowHeight = 46,
  resetKey = '',
}: {
  title: string
  toolbar?: ReactNode
  columns: Column<T>[]
  rows: T[]
  empty: ReactNode
  rowHeight?: number
  /** Goes back to the first page whenever this changes, e.g. with a filter. */
  resetKey?: string
}) {
  const { ref, rows: pageSize } = useRowsThatFit(rowHeight, HEADER)
  const [requested, setRequested] = useState({ key: resetKey, page: 0 })
  const setPage = (next: number) => setRequested({ key: resetKey, page: next })
  const pages = Math.max(1, Math.ceil(rows.length / pageSize))
  const page = Math.min(requested.key === resetKey ? requested.page : 0, pages - 1)
  const visible = rows.slice(page * pageSize, (page + 1) * pageSize)
  const cellClass = (column: Column<T>) =>
    `px-2 first:pl-4 last:pr-4 ${column.align === 'right' ? 'text-right' : 'text-left'} ${column.className ?? ''}`

  return (
    <section className="card flex min-h-0 flex-1 flex-col overflow-hidden" aria-label={title}>
      <div className="flex min-h-13 shrink-0 flex-wrap items-center gap-2 px-4 py-2">
        <h2 className="mr-auto text-sm font-bold">{title}</h2>
        {toolbar}
      </div>
      <div ref={ref} className="relative min-h-0 flex-1 overflow-x-auto desk:overflow-hidden">
        {rows.length === 0 ? (
          empty
        ) : (
          <table className="w-full table-auto border-collapse text-sm">
            <thead>
              <tr className="border-y border-oat/60 text-xs text-muted" style={{ height: HEADER }}>
                {columns.map((column) => (
                  <th key={column.header} scope="col" className={`font-semibold ${cellClass(column)}`}>
                    {column.hideHeader ? <span className="sr-only">{column.header}</span> : column.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr
                  key={row.id}
                  className="border-b border-oat/40 last:border-0"
                  style={{ height: rowHeight }}
                >
                  {columns.map((column) => (
                    <td key={column.header} className={cellClass(column)}>
                      {column.cell(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {pages > 1 && (
        <div className="flex h-11 shrink-0 items-center justify-between border-t border-oat/60 px-4 text-xs text-muted">
          <span>
            {page * pageSize + 1}–{Math.min(rows.length, (page + 1) * pageSize)} of {rows.length}
          </span>
          <div className="flex items-center gap-1">
            <button type="button" className="btn-icon" aria-label="Previous page" disabled={page === 0} onClick={() => setPage(page - 1)}>
              <ChevronLeft className="size-4" />
            </button>
            <span>
              Page {page + 1} of {pages}
            </span>
            <button type="button" className="btn-icon" aria-label="Next page" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>
              <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

export function RowActions({ children }: { children: ReactNode }) {
  return <div className="flex items-center justify-end gap-1">{children}</div>
}
