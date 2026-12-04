'use client'

import { TextField } from '@/components/ds/field'
import { Notice } from '@/components/ds/notice'
import { formatDate, plural } from '@/lib/core/format'
import { CalendarOff, MapPin, Plus } from 'lucide-react'
import { useState } from 'react'
import { DeleteDialog } from '@/components/crud/delete-dialog'
import { EntityList } from '@/components/crud/entity-list'
import { useEntityFilters } from '@/components/crud/use-entity-filters'
import { matchesState, stateFilter } from '@/components/crud/filters'
import { Badge } from '@/components/ds/badge'
import { Button } from '@/components/ds/button'
import { Card } from '@/components/ds/card'
import { clubColorClasses } from '@/components/ds/color-picker'
import { Dropdown } from '@/components/ds/dropdown'
import { useToast } from '@/components/ds/toast'
import { clubDeletionBlockers, clubUsage } from '@/lib/classes/deletion'
import type { ClubColor } from '@/lib/classes/club-schema'
import { cn } from '@/lib/core/cn'
import type { Club } from '@/lib/data/types'
import { useAppData } from '@/lib/data/provider'
import dynamic from 'next/dynamic'

// Opened on a click: its code is downloaded then, not with every visit to the page.
const ClubFormDrawer = dynamic(() => import('./club-form-drawer').then((m) => m.ClubFormDrawer))

const defaultFilters = { state: 'active' }
const filters = [stateFilter('Activas')]

export function ClubsView() {
  const toast = useToast()
  const app = useAppData()
  const { clubs, groups, students, closures, activeClubs, clubLabel, actions } = app
  const [form, setForm] = useState<{ club?: Club } | null>(null)
  const [deleting, setDeleting] = useState<Club | null>(null)
  const { query, setQuery, values, rows, onFilterChange, onClear } = useEntityFilters(clubs, defaultFilters, {
    text: (c) => `${c.name} ${c.address} ${c.city}`,
    match: (c, v) => matchesState(v.state, c.active),
  })
  const [closure, setClosure] = useState({ clubId: '', from: '', to: '', reason: '' })
  const [closureError, setClosureError] = useState('')
  const editClosure = (change: Partial<typeof closure>) => {
    setClosure((c) => ({ ...c, ...change }))
    setClosureError('')
  }

  const addClosure = () => {
    if (!closure.from || !closure.to || !closure.reason.trim() || closure.to < closure.from) {
      setClosureError(
        closure.to && closure.from && closure.to < closure.from
          ? 'La fecha final no puede ser anterior a la inicial.'
          : 'Indica las fechas de inicio y fin y el motivo.',
      )
      return
    }
    actions.addClosure({ id: crypto.randomUUID(), ...closure, reason: closure.reason.trim() })
    setClosure({ clubId: '', from: '', to: '', reason: '' })
    toast('Cierre añadido. No se generarán clases esos días ni contarán en el prorrateo.')
  }

  return (
    <>
      <EntityList
        title="Sedes"
        total={clubs.length}
        singular="sede"
        icon={MapPin}
        layout="cards"
        feminine
        emptyDescription="Prueba a cambiar el filtro o buscar por otro nombre."
        search={{ value: query, onChange: setQuery, placeholder: 'Buscar sede…', label: 'Buscar sede' }}
        filters={filters}
        filterValues={values}
        onFilterChange={onFilterChange}
        onClear={onClear}
        rows={rows}
        rowKey={(c) => c.id}
        rowName={(c) => c.name}
        columns={[]}
        onCreate={() => setForm({})}
        rowActions={(c) => [
          { label: 'Editar', onSelect: () => setForm({ club: c }) },
          {
            label: c.active ? 'Dar de baja' : 'Reactivar',
            onSelect: () => {
              actions.setClubActive(c.id, !c.active)
              toast(
                c.active ? 'Sede dada de baja.' : 'Sede reactivada.',
                'success',
                c.active
                  ? { label: 'Deshacer', onClick: () => actions.setClubActive(c.id, true) }
                  : undefined,
              )
            },
          },
          { label: 'Eliminar', tone: 'danger', onSelect: () => setDeleting(c) },
        ]}
        renderCard={(club, menu) => (
          <article
            className={cn(
              'overflow-hidden rounded-card border border-border bg-card shadow-card',
              !club.active && 'opacity-70',
            )}
          >
            <div className="relative">
              {club.photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={club.photo}
                  alt={`Foto de ${club.name}`}
                  width={1280}
                  height={720}
                  loading="lazy"
                  decoding="async"
                  className="aspect-[16/9] w-full object-cover"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className={cn(
                    'grid aspect-[16/9] w-full place-items-center text-5xl font-semibold text-white/90 dark:text-black/80',
                    clubColorClasses[club.color as ClubColor] ?? 'bg-success',
                  )}
                >
                  {club.name.charAt(0)}
                </div>
              )}
              <div className="absolute right-2 top-2 rounded-full bg-card/90 backdrop-blur">{menu}</div>
            </div>
            <div className="grid gap-2 p-4">
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-lg font-semibold">{club.name}</h2>
                {club.active ? null : <Badge>De baja</Badge>}
              </div>
              <p className="text-sm text-muted-foreground">
                {club.address}, {club.postalCode} {club.city}
              </p>
              <p className="text-xs text-muted-foreground">
                {club.courts} {club.courts === 1 ? 'pista' : 'pistas'} ·{' '}
                {plural(groups.filter((g) => g.clubId === club.id && g.active).length, 'grupo', 'grupos')} ·{' '}
                {plural(students.filter((s) => s.clubId === club.id && s.active).length, 'alumno', 'alumnos')}
              </p>
            </div>
          </article>
        )}
      >
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="p-5 lg:col-span-2">
            <h2 className="mb-2 text-sm font-semibold text-muted-foreground">Festivos y vacaciones</h2>
            <ul className="divide-y divide-border">
              {closures.map((c) => (
                <li key={c.id} className="flex items-center gap-3 py-3 text-sm">
                  <CalendarOff size={16} aria-hidden="true" className="text-muted-foreground" />
                  <span className="flex-1">
                    <span className="font-medium">{c.reason}</span>
                    <span className="ml-2 text-muted-foreground">
                      {c.clubId ? clubLabel(c.clubId) : 'Todas las sedes'}
                    </span>
                  </span>
                  <span className="tabular-nums text-muted-foreground">
                    {formatDate(c.from)}
                    {c.to !== c.from ? ` – ${formatDate(c.to)}` : ''}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
          <Card className="p-5">
            <h2 className="mb-3 text-sm font-semibold text-muted-foreground">Añadir cierre</h2>
            <div className="grid gap-3">
              <Dropdown
                aria-label="Sede"
                allLabel="Todas las sedes"
                value={closure.clubId}
                onChange={(clubId) => editClosure({ clubId })}
                options={activeClubs.map((c) => ({ value: c.id, label: c.name }))}
              />
              <div className="grid grid-cols-2 gap-2">
                <TextField
                  label="Desde"
                  id="closure-from"
                  type="date"
                  value={closure.from}
                  onChange={(e) => editClosure({ from: e.target.value })}
                />
                <TextField
                  label="Hasta"
                  id="closure-to"
                  type="date"
                  value={closure.to}
                  onChange={(e) => editClosure({ to: e.target.value })}
                />
              </div>
              <TextField
                label="Motivo"
                id="closure-reason"
                placeholder="Festivo, vacaciones…"
                value={closure.reason}
                onChange={(e) => editClosure({ reason: e.target.value })}
              />
              {closureError ? <Notice tone="error">{closureError}</Notice> : null}
              <Button onClick={addClosure}>
                <Plus size={16} aria-hidden="true" />
                Añadir cierre
              </Button>
            </div>
          </Card>
        </div>
      </EntityList>
      {form ? (
        <ClubFormDrawer key={form.club?.id ?? 'new'} club={form.club} onClose={() => setForm(null)} />
      ) : null}
      {deleting ? (
        <DeleteDialog
          open
          name={deleting.name}
          blockers={clubDeletionBlockers(clubUsage(app, deleting.id))}
          onClose={() => setDeleting(null)}
          onDelete={() => {
            actions.deleteClub(deleting.id)
            setDeleting(null)
            toast('Sede eliminada.')
          }}
          onDeactivate={() => {
            const id = deleting.id
            actions.setClubActive(id, false)
            setDeleting(null)
            toast('Sede dada de baja.', 'success', {
              label: 'Deshacer',
              onClick: () => actions.setClubActive(id, true),
            })
          }}
        />
      ) : null}
    </>
  )
}
