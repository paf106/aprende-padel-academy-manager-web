'use client'

import { Users } from 'lucide-react'
import { useState } from 'react'
import { ConfirmDialog } from '@/components/crud/confirm-dialog'
import { DeleteDialog } from '@/components/crud/delete-dialog'
import { EntityList } from '@/components/crud/entity-list'
import { useEntityFilters } from '@/components/crud/use-entity-filters'
import {
  categoryFilter,
  clubFilter,
  levelFilter,
  matchesState,
  stateFilter,
  teacherFilter,
} from '@/components/crud/filters'
import { Badge, ActiveBadge } from '@/components/ds/badge'
import { useToast } from '@/components/ds/toast'
import { defaultCapacity } from '@/lib/classes/capacity'
import { groupDeletionBlockers, groupUsage } from '@/lib/classes/deletion'
import type { Group } from '@/lib/data/types'
import { categoryLabels, levelLabels } from '@/lib/core/labels'
import { useAppData } from '@/lib/data/provider'
import { WEEKDAY_OPTIONS } from '@/lib/classes/weekdays'
import dynamic from 'next/dynamic'

// Opened on a click: its code is downloaded then, not with every visit to the page.
const GroupFormDrawer = dynamic(() => import('./group-form-drawer').then((m) => m.GroupFormDrawer))

const defaultFilters = { club: '', teacher: '', category: '', level: '', state: 'active' }

export function GroupsView() {
  const toast = useToast()
  const { groups, sessions, teachers, activeClubs, clubLabel, teacherLabel, actions } = useAppData()
  const [form, setForm] = useState<{ group?: Group } | null>(null)
  const [deleting, setDeleting] = useState<Group | null>(null)
  const [deactivating, setDeactivating] = useState<Group | null>(null)
  const { query, setQuery, values, rows, onFilterChange, onClear } = useEntityFilters(
    groups,
    defaultFilters,
    {
      text: (g) => g.name,
      match: (g, v) =>
        (!v.club || g.clubId === v.club) &&
        (!v.teacher || g.teacherId === v.teacher) &&
        (!v.category || g.category === v.category) &&
        (!v.level || g.level === v.level) &&
        matchesState(v.state, g.active),
    },
  )
  const pendingOf = (g: Group | null) =>
    g ? sessions.filter((s) => s.groupId === g.id && s.status === 'pending').length : 0
  const filters = [
    clubFilter(activeClubs),
    teacherFilter(teachers),
    categoryFilter(),
    levelFilter(),
    stateFilter(),
  ]

  return (
    <>
      <EntityList
        title="Grupos"
        total={groups.length}
        singular="grupo"
        icon={Users}
        emptyDescription="Prueba a quitar algún filtro o buscar por otro nombre."
        search={{ value: query, onChange: setQuery, placeholder: 'Buscar grupo…', label: 'Buscar grupo' }}
        filters={filters}
        filterValues={values}
        onFilterChange={onFilterChange}
        onClear={onClear}
        summary={`${rows.length} de ${groups.length}`}
        rows={rows}
        rowKey={(g) => g.id}
        rowName={(g) => g.name}
        onCreate={() => setForm({})}
        columns={[
          { key: 'name', header: 'Grupo', cell: (g) => <span className="font-medium">{g.name}</span> },
          { key: 'club', hideOnPhone: true, header: 'Sede', cell: (g) => clubLabel(g.clubId) },
          {
            key: 'schedule',
            header: 'Horario',
            cell: (g) => `${WEEKDAY_OPTIONS[g.weekday - 1]?.label} ${g.start} · ${g.duration} min`,
          },
          { key: 'teacher', hideOnPhone: true, header: 'Profesor', cell: (g) => teacherLabel(g.teacherId) },
          {
            key: 'level',
            header: 'Categoría',
            cell: (g) => `${categoryLabels[g.category]} · ${levelLabels[g.level]}`,
          },
          {
            key: 'occupancy',
            header: 'Plazas',
            align: 'right',
            cell: (g) => {
              const capacity = defaultCapacity[g.category]
              return (
                <Badge tone={g.studentIds.length >= capacity ? 'danger' : 'brand'}>
                  {g.studentIds.length}/{capacity}
                </Badge>
              )
            },
          },
          {
            key: 'status',
            header: 'Estado',
            cell: (g) => <ActiveBadge active={g.active} />,
          },
        ]}
        rowActions={(g) => [
          { label: 'Editar', onSelect: () => setForm({ group: g }) },
          {
            label: g.active ? 'Dar de baja' : 'Reactivar',
            onSelect: () => {
              if (g.active) {
                setDeactivating(g)
                return
              }
              actions.setGroupActive(g.id, true)
              toast('Grupo reactivado. Sus clases vuelven al calendario.')
            },
          },
          { label: 'Eliminar', tone: 'danger', onSelect: () => setDeleting(g) },
        ]}
      />
      {form ? (
        <GroupFormDrawer key={form.group?.id ?? 'new'} group={form.group} onClose={() => setForm(null)} />
      ) : null}
      {deleting ? (
        <DeleteDialog
          open
          name={deleting.name}
          sessionIds={sessions
            .filter((s) => s.groupId === deleting.id && s.status === 'pending')
            .map((s) => s.id)}
          blockers={groupDeletionBlockers(groupUsage({ sessions }, deleting.id))}
          onClose={() => setDeleting(null)}
          onDelete={() => {
            actions.deleteGroup(deleting.id)
            setDeleting(null)
            toast('Grupo eliminado.')
          }}
          onDeactivate={() => {
            actions.setGroupActive(deleting.id, false)
            setDeleting(null)
            toast('Grupo finalizado.')
          }}
        />
      ) : null}
      <ConfirmDialog
        open={deactivating !== null}
        title="Dar de baja el grupo"
        description={`Se dará de baja «${deactivating?.name ?? ''}» y se quitarán del calendario sus ${pendingOf(deactivating)} clases pendientes. Las clases ya terminadas se conservan.`}
        confirmLabel="Dar de baja grupo"
        onClose={() => setDeactivating(null)}
        onConfirm={() => {
          if (!deactivating) return
          actions.setGroupActive(deactivating.id, false)
          setDeactivating(null)
          toast('Grupo finalizado. Se quitaron sus clases pendientes.')
        }}
      />
    </>
  )
}
