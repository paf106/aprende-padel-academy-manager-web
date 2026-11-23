'use client'

import { GraduationCap } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState, useDeferredValue } from 'react'
import { DeleteDialog } from '@/components/crud/delete-dialog'
import { Button } from '@/components/ds/button'
import { EntityList } from '@/components/crud/entity-list'
import { Badge, ActiveBadge } from '@/components/ds/badge'
import type { FilterDef } from '@/components/ds/filter-bar'
import { useToast } from '@/components/ds/toast'
import { studentDeletionBlockers } from '@/lib/classes/deletion'
import { categoryLabels, levelLabels } from '@/lib/core/labels'
import { studentCategories, studentLevels } from '@/lib/core/types'
import { fullName, type Club, type Student } from '@/lib/data/types'
import { studentUsage } from '@/lib/data/mutations'
import { useAppData } from '@/lib/data/provider'
import dynamic from 'next/dynamic'

// Opened on a click: its code is downloaded then, not with every visit to the page.
const StudentFormDrawer = dynamic(() => import('./student-form-drawer').then((m) => m.StudentFormDrawer))

const defaultFilters = { club: '', level: '', category: '', state: 'active' }

const buildFilters = (clubs: readonly Club[]): FilterDef[] => [
  {
    key: 'club',
    label: 'Sede',
    allLabel: 'Todas las sedes',
    options: clubs.map((c) => ({ value: c.id, label: c.name })),
  },
  {
    key: 'level',
    label: 'Nivel',
    allLabel: 'Todos los niveles',
    options: studentLevels.map((l) => ({ value: l, label: levelLabels[l] })),
  },
  {
    key: 'category',
    label: 'Categoría',
    allLabel: 'Todas las categorías',
    options: studentCategories.map((c) => ({ value: c, label: categoryLabels[c] })),
  },
  {
    key: 'state',
    label: 'Estado',
    allLabel: 'Todos los estados',
    options: [
      { value: 'active', label: 'Activos' },
      { value: 'inactive', label: 'De baja' },
      { value: 'review', label: 'Datos por completar' },
    ],
  },
]

export function StudentsView() {
  const router = useRouter()
  const toast = useToast()
  const { students, groups, activeClubs, clubLabel, actions } = useAppData()
  const filters = buildFilters(activeClubs)
  const [query, setQuery] = useState('')
  // The box answers every keystroke at once; the list behind it may lag a moment on a long list.
  const deferredQuery = useDeferredValue(query)
  const [values, setValues] = useState(defaultFilters)
  const [form, setForm] = useState<{ student?: Student } | null>(null)
  const [deleting, setDeleting] = useState<Student | null>(null)

  const rows = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase()
    return students.filter(
      (s) =>
        (!q || fullName(s).toLowerCase().includes(q)) &&
        (!values.club || s.clubId === values.club) &&
        (!values.level || s.level === values.level) &&
        (!values.category || s.category === values.category) &&
        (!values.state ||
          (values.state === 'review' ? s.needsReview : (values.state === 'active') === s.active)),
    )
  }, [students, deferredQuery, values])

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
        onFilterChange={(key, value) => setValues((current) => ({ ...current, [key]: value }))}
        onClear={() => {
          setQuery('')
          setValues(defaultFilters)
        }}
        summary={`${rows.length} de ${students.length}`}
        rows={rows}
        rowKey={(s) => s.id}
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
          { key: 'category', header: 'Categoría', cell: (s) => categoryLabels[s.category] },
          { key: 'level', header: 'Nivel', cell: (s) => levelLabels[s.level] },
          { key: 'club', header: 'Sede habitual', cell: (s) => clubLabel(s.clubId) },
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
          blockers={studentDeletionBlockers(studentUsage(groups, deleting.id))}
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
