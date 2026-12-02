'use client'

import { Plus, Trophy } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import { Badge } from '@/components/ds/badge'
import { Button } from '@/components/ds/button'
import { Card } from '@/components/ds/card'
import { DataTable } from '@/components/ds/data-table'
import { EmptyState } from '@/components/ds/empty-state'
import { FilterBar, type FilterDef } from '@/components/ds/filter-bar'
import { PageContainer, PageToolbar } from '@/components/ds/page-header'
import { formatDate } from '@/lib/core/format'
import { useAppData } from '@/lib/data/provider'
import { counts, isPast, registrationOpen } from '@/lib/tournaments/rules'
import {
  formatLabels,
  kindLabels,
  tournamentKinds,
  type TournamentWithEntries,
} from '@/lib/tournaments/types'
import dynamic from 'next/dynamic'

// Opened on a click: its code is downloaded then, not with every visit to the page.
const TournamentFormDrawer = dynamic(() =>
  import('./tournament-form-drawer').then((m) => m.TournamentFormDrawer),
)

type Clock = { date: string; time: string }

/** One word for where a tournament is in its life, shared by the list and the detail. */
export function tournamentState(event: TournamentWithEntries, now: Clock) {
  if (event.status === 'cancelled') return { label: 'Cancelado', tone: 'danger' as const }
  if (isPast(event, now.date)) return { label: 'Finalizado', tone: 'neutral' as const }
  if (!registrationOpen(event, now)) return { label: 'Inscripción cerrada', tone: 'info' as const }
  return { label: 'Inscripción abierta', tone: 'brand' as const }
}

export const dateRange = (event: Pick<TournamentWithEntries, 'date' | 'endDate'>) =>
  event.endDate ? `${formatDate(event.date)} – ${formatDate(event.endDate)}` : formatDate(event.date)

const defaultFilters = { when: 'upcoming' }

export function TournamentsView({ tournaments, now }: { tournaments: TournamentWithEntries[]; now: Clock }) {
  const router = useRouter()
  const { activeClubs, clubLabel } = useAppData()
  const [values, setValues] = useState<Record<string, string>>(defaultFilters)
  const [creating, setCreating] = useState(false)

  const filters: FilterDef[] = [
    {
      key: 'when',
      label: 'Cuándo',
      allLabel: 'Todos',
      options: [
        { value: 'upcoming', label: 'Próximos' },
        { value: 'past', label: 'Pasados' },
        { value: 'cancelled', label: 'Cancelados' },
      ],
    },
    {
      key: 'kind',
      label: 'Tipo',
      allLabel: 'Todos los tipos',
      options: tournamentKinds.map((k) => ({ value: k, label: kindLabels[k] })),
    },
    {
      key: 'club',
      label: 'Sede',
      allLabel: 'Todas las sedes',
      options: activeClubs.map((c) => ({ value: c.id, label: c.name })),
    },
  ]

  const rows = useMemo(
    () =>
      tournaments
        .filter((t) => {
          if (values.kind && t.kind !== values.kind) return false
          if (values.club && t.clubId !== values.club) return false
          if (values.when === 'cancelled') return t.status === 'cancelled'
          if (values.when === 'past') return t.status === 'open' && isPast(t, now.date)
          if (values.when === 'upcoming') return t.status === 'open' && !isPast(t, now.date)
          return true
        })
        .sort(
          (a, b) =>
            (values.when === 'past' ? -1 : 1) *
            `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`),
        ),
    [tournaments, values, now.date],
  )

  return (
    <PageContainer>
      <PageToolbar
        title="Torneos"
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus size={16} aria-hidden="true" />
            <span className="hidden sm:inline">Nuevo torneo</span>
            <span className="sm:hidden">Nuevo</span>
          </Button>
        }
      >
        <FilterBar
          filters={filters}
          values={values}
          onChange={(key, value) => setValues((current) => ({ ...current, [key]: value }))}
          onClear={() => setValues(defaultFilters)}
        />
      </PageToolbar>
      <Card>
        <DataTable
          rows={rows}
          rowKey={(t) => t.id}
          onRowClick={(t) => router.push(`/tournaments/${t.id}`)}
          empty={
            <EmptyState
              icon={Trophy}
              title={tournaments.length === 0 ? 'Todavía no hay torneos' : 'Ningún torneo coincide'}
              description={
                tournaments.length === 0
                  ? 'Crea el primero: un torneo, un pozo, un americano o una liga.'
                  : 'Prueba a cambiar los filtros.'
              }
              action={
                tournaments.length === 0 ? (
                  <Button onClick={() => setCreating(true)}>Nuevo torneo</Button>
                ) : undefined
              }
            />
          }
          columns={[
            {
              key: 'title',
              header: 'Torneo',
              cell: (t) => (
                <span className="grid gap-0.5">
                  <Link
                    href={`/tournaments/${t.id}`}
                    onClick={(event) => event.stopPropagation()}
                    className="font-medium hover:text-brand"
                  >
                    {t.title}
                  </Link>
                  <span className="text-xs text-muted-foreground">
                    {kindLabels[t.kind]} · {formatLabels[t.format]}
                  </span>
                </span>
              ),
            },
            {
              key: 'date',
              header: 'Fecha',
              cell: (t) => (
                <span className="whitespace-nowrap">
                  {dateRange(t)} · {t.startTime}
                </span>
              ),
            },
            { key: 'club', hideOnPhone: true, header: 'Sede', cell: (t) => clubLabel(t.clubId) },
            {
              key: 'places',
              header: 'Plazas',
              align: 'right',
              cell: (t) => {
                const c = counts(t, t.entries)
                return (
                  <span className="grid justify-items-end gap-0.5">
                    <span className="font-medium">
                      {c.confirmed}/{t.maxParticipants}
                    </span>
                    {c.waitlist > 0 ? (
                      <span className="text-xs text-muted-foreground">{c.waitlist} en espera</span>
                    ) : null}
                    {c.missingForMinimum > 0 && t.status === 'open' && !isPast(t, now.date) ? (
                      <span className="text-xs text-warning">Faltan {c.missingForMinimum}</span>
                    ) : null}
                  </span>
                )
              },
            },
            {
              key: 'state',
              header: 'Estado',
              cell: (t) => {
                const state = tournamentState(t, now)
                return <Badge tone={state.tone}>{state.label}</Badge>
              },
            },
          ]}
        />
      </Card>
      {creating ? (
        <TournamentFormDrawer
          onClose={() => setCreating(false)}
          onSaved={(id) => {
            setCreating(false)
            router.push(`/tournaments/${id}`)
          }}
        />
      ) : null}
    </PageContainer>
  )
}
