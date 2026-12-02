'use client'

import { GraduationCap } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { DeleteDialog } from '@/components/crud/delete-dialog'
import { Button } from '@/components/ds/button'
import { EntityList } from '@/components/crud/entity-list'
import { useEntityFilters } from '@/components/crud/use-entity-filters'
import { categoryFilter, clubFilter, levelFilter, matchesState, stateFilter } from '@/components/crud/filters'
import { Badge, ActiveBadge } from '@/components/ds/badge'
import { useToast } from '@/components/ds/toast'
import { studentDeletionBlockers, studentUsage } from '@/lib/classes/deletion'
import { categoryLabels, levelLabels } from '@/lib/core/labels'
import { fullName, type Student } from '@/lib/data/types'
import { useAppData } from '@/lib/data/provider'
import dynamic from 'next/dynamic'

// Opened on a click: its code is downloaded then, not with every visit to the page.
const StudentFormDrawer = dynamic(() => import('./student-form-drawer').then((m) => m.StudentFormDrawer))

const defaultFilters = { club: '', level: '', category: '', state: 'active' }

export function StudentsView() {
  const router = useRouter()
  const toast = useToast()
  const app = useAppData()
  const { students, activeClubs, clubLabel, actions } = app
  const filters = [
    clubFilter(activeClubs),
    levelFilter(),
    categoryFilter(),
    stateFilter('Activos', [{ value: 'review', label: 'Datos por completar' }]),
  ]
  const [form, setForm] = useState<{ student?: Student } | null>(null)
  const [deleting, setDeleting] = useState<Student | null>(null)
  const { query, setQuery, values, rows, onFilterChange, onClear } = useEntityFilters(
    students,
    defaultFilters,
    {
      text: fullName,
      match: (s, v) =>
        (!v.club || s.clubId === v.club) &&
        (!v.level || s.level === v.level) &&
        (!v.category || s.category === v.category) &&
        (v.state === 'review' ? s.needsReview : matchesState(v.state, s.active)),
    },
  )

  return (
    <>
      <EntityList
        title="Alumnos"
        total={students.length}
        firstRunExtra={
          <Button variant="secondary" onClick={() => router.push('/import')}>
            Importar CSV
          </Button>
        }
        singular="alumno"
        icon={GraduationCap}
        emptyDescription="Prueba a quitar algún filtro o buscar por otro nombre."
        search={{
          value: query,
          onChange: setQuery,
          placeholder: 'Buscar por nombre…',
          label: 'Buscar alumno',
        }}
        filters={filters}
        filterValues={values}
        onFilterChange={onFilterChange}
        onClear={onClear}
        summary={`${rows.length} de ${students.length}`}
        rows={rows}
        rowKey={(s) => s.id}
        rowName={fullName}
        onCreate={() => setForm({})}
        onRowClick={(s) => router.push(`/students/${s.id}`)}
        columns={[
          {
            key: 'name',
            header: 'Alumno',
            cell: (s) => (
              <Link
                href={`/students/${s.id}`}
                className="font-medium hover:text-brand"
                onClick={(e) => e.stopPropagation()}
              >
                {fullName(s)}
              </Link>
            ),
          },
          {
            key: 'category',
            hideOnPhone: true,
            header: 'Categoría',
            cell: (s) => categoryLabels[s.category],
          },
          { key: 'level', hideOnPhone: true, header: 'Nivel', cell: (s) => levelLabels[s.level] },
          { key: 'club', hideOnPhone: true, header: 'Sede habitual', cell: (s) => clubLabel(s.clubId) },
          {
            key: 'status',
            header: 'Estado',
            cell: (s) =>
              s.needsReview ? (
                <Badge tone="warning">Datos por completar</Badge>
              ) : (
                <ActiveBadge active={s.active} />
              ),
          },
        ]}
        rowActions={(s) => [
          { label: 'Ver ficha', onSelect: () => router.push(`/students/${s.id}`) },
          { label: 'Editar', onSelect: () => setForm({ student: s }) },
          {
            label: s.active ? 'Dar de baja' : 'Reactivar',
            onSelect: () => {
              const wasActive = s.active
              actions.setStudentActive(s.id, !wasActive)
              toast(
                wasActive ? 'Alumno dado de baja.' : 'Alumno reactivado.',
                'success',
                wasActive
                  ? { label: 'Deshacer', onClick: () => actions.setStudentActive(s.id, true) }
                  : undefined,
              )
            },
          },
          { label: 'Eliminar', tone: 'danger', onSelect: () => setDeleting(s) },
        ]}
      />
      {form ? (
        <StudentFormDrawer
          key={form.student?.id ?? 'new'}
          student={form.student}
          onClose={() => setForm(null)}
        />
      ) : null}
      {deleting ? (
        <DeleteDialog
          open
          name={fullName(deleting)}
          person
          blockers={studentDeletionBlockers(studentUsage(app, deleting.id))}
          onClose={() => setDeleting(null)}
          onDelete={() => {
            actions.deleteStudent(deleting.id)
            setDeleting(null)
            toast('Alumno eliminado.')
          }}
          onDeactivate={() => {
            actions.setStudentActive(deleting.id, false)
            setDeleting(null)
            toast('Alumno dado de baja.')
          }}
        />
      ) : null}
    </>
  )
}
