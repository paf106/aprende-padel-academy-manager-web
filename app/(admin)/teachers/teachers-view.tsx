'use client'

import { UserRound } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import { DeleteDialog } from '@/components/crud/delete-dialog'
import { EntityList } from '@/components/crud/entity-list'
import { useEntityFilters } from '@/components/crud/use-entity-filters'
import { clubFilter, matchesState, stateFilter } from '@/components/crud/filters'
import { ActiveBadge } from '@/components/ds/badge'
import { useToast } from '@/components/ds/toast'
import { teacherDeletionBlockers, teacherUsage } from '@/lib/classes/deletion'
import { formatMoney } from '@/lib/core/money'
import { buildSettlements } from '@/lib/data/billing'
import { teacherName, type Teacher } from '@/lib/data/types'
import { useAppData } from '@/lib/data/provider'
import dynamic from 'next/dynamic'

// Opened on a click: its code is downloaded then, not with every visit to the page.
const TeacherFormDrawer = dynamic(() => import('./teacher-form-drawer').then((m) => m.TeacherFormDrawer))

const defaultFilters = { club: '', state: 'active' }

export function TeachersView({ today }: { today: string }) {
  const router = useRouter()
  const toast = useToast()
  const demo = useAppData()
  const { teachers, groups, activeClubs, clubLabel, actions } = demo
  const settlements = useMemo(() => buildSettlements(demo, today), [demo, today])
  const filters = [clubFilter(activeClubs), stateFilter()]
  const [form, setForm] = useState<{ teacher?: Teacher } | null>(null)
  const [deleting, setDeleting] = useState<Teacher | null>(null)
  const { query, setQuery, values, rows, onFilterChange, onClear } = useEntityFilters(
    teachers,
    defaultFilters,
    {
      text: teacherName,
      match: (t, v) => (!v.club || t.clubIds.includes(v.club)) && matchesState(v.state, t.active),
    },
  )

  return (
    <>
      <EntityList
        title="Profesores"
        total={demo.teachers.length}
        singular="profesor"
        icon={UserRound}
        emptyDescription="Prueba a quitar algún filtro o buscar por otro nombre."
        search={{
          value: query,
          onChange: setQuery,
          placeholder: 'Buscar por nombre…',
          label: 'Buscar profesor',
        }}
        filters={filters}
        filterValues={values}
        onFilterChange={onFilterChange}
        onClear={onClear}
        rows={rows}
        rowKey={(t) => t.id}
        rowName={teacherName}
        onCreate={() => setForm({})}
        onRowClick={(t) => router.push(`/teachers/${t.id}`)}
        columns={[
          {
            key: 'name',
            header: 'Profesor',
            cell: (t) => (
              <Link
                href={`/teachers/${t.id}`}
                className="font-medium hover:text-brand"
                onClick={(e) => e.stopPropagation()}
              >
                {teacherName(t)}
              </Link>
            ),
          },
          {
            key: 'clubs',
            hideOnPhone: true,
            header: 'Sedes',
            cell: (t) => t.clubIds.map((id) => clubLabel(id)).join(', '),
          },
          {
            key: 'groups',
            hideOnPhone: true,
            header: 'Grupos',
            align: 'right',
            cell: (t) => groups.filter((g) => g.teacherId === t.id).length,
          },
          {
            key: 'month',
            hideOnPhone: true,
            header: 'Liquidación del mes',
            align: 'right',
            cell: (t) => formatMoney(settlements.find((s) => s.teacherId === t.id)?.totalCents ?? 0),
          },
          {
            key: 'status',
            header: 'Estado',
            cell: (t) => <ActiveBadge active={t.active} />,
          },
        ]}
        rowActions={(t) => [
          { label: 'Ver ficha', onSelect: () => router.push(`/teachers/${t.id}`) },
          { label: 'Editar', onSelect: () => setForm({ teacher: t }) },
          {
            label: t.active ? 'Dar de baja' : 'Reactivar',
            onSelect: () => {
              actions.setTeacherActive(t.id, !t.active)
              toast(
                t.active ? 'Profesor dado de baja.' : 'Profesor reactivado.',
                'success',
                t.active
                  ? { label: 'Deshacer', onClick: () => actions.setTeacherActive(t.id, true) }
                  : undefined,
              )
            },
          },
          { label: 'Eliminar', tone: 'danger', onSelect: () => setDeleting(t) },
        ]}
      />
      {form ? (
        <TeacherFormDrawer
          key={form.teacher?.id ?? 'new'}
          teacher={form.teacher}
          onClose={() => setForm(null)}
        />
      ) : null}
      {deleting ? (
        <DeleteDialog
          open
          name={teacherName(deleting)}
          person
          blockers={teacherDeletionBlockers(teacherUsage(demo, deleting.id))}
          onClose={() => setDeleting(null)}
          onDelete={() => {
            actions.deleteTeacher(deleting.id)
            setDeleting(null)
            toast('Profesor eliminado.')
          }}
          onDeactivate={() => {
            const id = deleting.id
            actions.setTeacherActive(id, false)
            setDeleting(null)
            toast('Profesor dado de baja.', 'success', {
              label: 'Deshacer',
              onClick: () => actions.setTeacherActive(id, true),
            })
          }}
        />
      ) : null}
    </>
  )
}
