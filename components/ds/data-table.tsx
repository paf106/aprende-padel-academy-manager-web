import type { ReactNode } from 'react'
import { cn } from '@/lib/core/cn'

export type Column<T> = {
  key: string
  header: string
  className?: string
  align?: 'left' | 'right'
  /** Hidden on phones: for what is worth having on a desktop but not worth scrolling sideways for. */
  hideOnPhone?: boolean
  cell: (row: T) => ReactNode
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  empty,
  onRowClick,
}: {
  columns: readonly Column<T>[]
  rows: readonly T[]
  rowKey: (row: T) => string
  empty?: ReactNode
  onRowClick?: (row: T) => void
}) {
  if (rows.length === 0) {
    return empty ? (
      <>{empty}</>
    ) : (
      <p className="px-6 py-10 text-center text-sm text-muted-foreground">No hay nada que mostrar.</p>
    )
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs font-medium text-muted-foreground">
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={cn(
                  'px-4 py-3 font-medium',
                  column.align === 'right' && 'text-right',
                  column.hideOnPhone && 'max-md:hidden',
                  column.className,
                )}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={cn(
                'border-b border-border/60 transition-colors last:border-0',
                onRowClick && 'cursor-pointer hover:bg-muted/50',
              )}
            >
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={cn(
                    'px-4 py-3',
                    column.align === 'right' && 'text-right tabular-nums',
                    column.hideOnPhone && 'max-md:hidden',
                    column.className,
                  )}
                >
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
