'use client'

import { Plus, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { ActionsMenu, type MenuAction } from '@/components/ds/actions-menu'
import { Button } from '@/components/ds/button'
import { Card } from '@/components/ds/card'
import { DataTable, type Column } from '@/components/ds/data-table'
import { EmptyState } from '@/components/ds/empty-state'
import { FilterBar, type FilterDef } from '@/components/ds/filter-bar'
import { SearchInput } from '@/components/ds/input'
import { PageContainer, PageToolbar } from '@/components/ds/page-header'

export function EntityList<T>({
  title,
  singular,
  icon,
  emptyDescription,
  total,
  firstRunExtra,
  search,
  filters,
  filterValues,
  onFilterChange,
  onClear,
  columns,
  rows,
  rowKey,
  rowActions,
  rowName,
  onCreate,
  onRowClick,
  layout = 'table',
  feminine = false,
  renderCard,
  children,
}: {
  title: string
  singular: string
  icon: LucideIcon
  emptyDescription: string
  /** How many exist before any search or filter. When it is 0 the screen invites to create the first one. */
  total?: number
  /** Extra actions for the first-run empty state, next to the create button (an import link, for example). */
  firstRunExtra?: ReactNode
  search: { value: string; onChange: (value: string) => void; placeholder: string; label: string }
  filters: readonly FilterDef[]
  filterValues: Record<string, string>
  onFilterChange: (key: string, value: string) => void
  onClear: () => void
  columns: readonly Column<T>[]
  rows: readonly T[]
  rowKey: (row: T) => string
  rowActions: (row: T) => readonly MenuAction[]
  /** Who the row is about, so each menu button has its own name ("Acciones de Ana Ruiz"). */
  rowName: (row: T) => string
  onCreate: () => void
  onRowClick?: (row: T) => void
  layout?: 'table' | 'cards'
  /** Grammatical gender of the entity name, for "Nueva sede" and "Ninguna sede coincide". */
  feminine?: boolean
  /** Card renderer for layout="cards"; receives the row and its actions menu. */
  renderCard?: (row: T, actions: ReactNode) => ReactNode
  /** Extra content rendered below the list. */
  children?: ReactNode
}) {
  const firstRun = total === 0
  const empty = firstRun ? (
    <EmptyState
      icon={icon}
      title={`Aún no hay ${title.toLowerCase()}`}
      description={`${feminine ? 'Crea la primera' : 'Crea el primero'} para empezar.`}
      action={
        <div className="flex flex-wrap justify-center gap-2">
          <Button onClick={onCreate}>
            <Plus size={16} aria-hidden="true" />
            {feminine ? 'Nueva' : 'Nuevo'} {singular}
          </Button>
          {firstRunExtra}
        </div>
      }
    />
  ) : (
    <EmptyState
      icon={icon}
      title={`${feminine ? 'Ninguna' : 'Ningún'} ${singular} coincide`}
      description={emptyDescription}
    />
  )
  const allColumns: Column<T>[] = [
    ...columns,
    {
      key: 'actions',
      header: '',
      align: 'right',
      className: 'w-12',
      cell: (row) => (
        <ActionsMenu size="sm" label={`Acciones de ${rowName(row)}`} actions={rowActions(row)} />
      ),
    },
  ]
  return (
    <PageContainer>
      <PageToolbar
        title={title}
        actions={
          <Button onClick={onCreate}>
            <Plus size={16} aria-hidden="true" />
            {feminine ? 'Nueva' : 'Nuevo'} {singular}
          </Button>
        }
      >
        <FilterBar
          filters={filters}
          values={filterValues}
          onChange={onFilterChange}
          onClear={onClear}
          extraActive={Boolean(search.value)}
        />
      </PageToolbar>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SearchInput
          aria-label={search.label}
          placeholder={search.placeholder}
          value={search.value}
          onChange={(event) => search.onChange(event.target.value)}
          className="w-full sm:w-72"
        />
        {total !== undefined ? (
          <span className="text-sm text-muted-foreground">
            {rows.length} de {total}
          </span>
        ) : null}
      </div>
      {layout === 'cards' && renderCard ? (
        rows.length === 0 ? (
          <Card>{empty}</Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {rows.map((row) => (
              <div
                key={rowKey(row)}
                className="[contain-intrinsic-size:auto_10rem] [content-visibility:auto]"
              >
                {renderCard(
                  row,
                  <ActionsMenu size="sm" label={`Acciones de ${rowName(row)}`} actions={rowActions(row)} />,
                )}
              </div>
            ))}
          </div>
        )
      ) : (
        <Card>
          <DataTable columns={allColumns} rows={rows} rowKey={rowKey} onRowClick={onRowClick} empty={empty} />
        </Card>
      )}
      {children}
    </PageContainer>
  )
}
