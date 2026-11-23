'use client'

import { CalendarRange } from 'lucide-react'
import { useMemo, useState, useDeferredValue } from 'react'
import { ConfirmDialog } from '@/components/crud/confirm-dialog'
import { DeleteDialog } from '@/components/crud/delete-dialog'
import { EntityList } from '@/components/crud/entity-list'
import { Badge, ActiveBadge } from '@/components/ds/badge'
import type { FilterDef } from '@/components/ds/filter-bar'
import { useToast } from '@/components/ds/toast'
import { defaultCapacity } from '@/lib/classes/capacity'
import { courseDeletionBlockers } from '@/lib/classes/course-schema'
import { categoryLabels } from '@/lib/core/labels'
import { teacherName, type Club, type Course, type Teacher } from '@/lib/data/types'
import { useAppData } from '@/lib/data/provider'
import { WEEKDAY_OPTIONS } from '@/lib/classes/weekdays'
import dynamic from 'next/dynamic'

// Opened on a click: its code is downloaded then, not with every visit to the page.
const CourseFormDrawer = dynamic(() => import('./course-form-drawer').then((m) => m.CourseFormDrawer))

const defaultFilters = { club: '', teacher: '', state: 'active' }

const buildFilters = (clubs: readonly Club[], teachers: readonly Teacher[]): FilterDef[] => [
  {
    key: 'club',
    label: 'Sede',
    allLabel: 'Todas las sedes',
    options: clubs.map((c) => ({ value: c.id, label: c.name })),
  },
  {
    key: 'teacher',
    label: 'Profesor',
    allLabel: 'Todos los profesores',
    options: teachers.filter((t) => t.active).map((t) => ({ value: t.id, label: teacherName(t) })),
  },
  {
    key: 'state',
    label: 'Estado',
    allLabel: 'Todos los estados',
    options: [
      { value: 'active', label: 'Activos' },
      { value: 'inactive', label: 'De baja' },
    ],
  },
]

const dayNames = (weekdays: number[]) =>
  weekdays.map((d) => WEEKDAY_OPTIONS[d - 1]?.label.slice(0, 3)).join(', ')
const shortDate = (date: string) => date.split('-').reverse().slice(0, 2).join('/')

export function CoursesView() {
  const toast = useToast()
  const { courses, sessions, teachers, activeClubs, clubLabel, teacherLabel, actions } = useAppData()
  const [query, setQuery] = useState('')
  // The box answers every keystroke at once; the list behind it may lag a moment on a long list.
  const deferredQuery = useDeferredValue(query)
  const [values, setValues] = useState(defaultFilters)
  const [form, setForm] = useState<{ course?: Course } | null>(null)
  const [deleting, setDeleting] = useState<Course | null>(null)
  const [deactivating, setDeactivating] = useState<Course | null>(null)
  const pendingOf = (c: Course | null) =>
    c ? sessions.filter((s) => s.courseId === c.id && s.status === 'pending').length : 0
  const filters = buildFilters(activeClubs, teachers)

  const rows = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase()
    return courses.filter(
      (c) =>
        (!q || c.name.toLowerCase().includes(q)) &&
        (!values.club || c.clubId === values.club) &&
        (!values.teacher || c.teacherId === values.teacher) &&
        (!values.state || (values.state === 'active') === c.active),
    )
  }, [courses, deferredQuery, values])

  return (
    <>
      <EntityList
        title="Cursos"
        total={courses.length}
        singular="curso"
        icon={CalendarRange}
        emptyDescription="Prueba a quitar algún filtro o crea un curso intensivo."
        search={{ value: query, onChange: setQuery, placeholder: 'Buscar curso…', label: 'Buscar curso' }}
        filters={filters}
        filterValues={values}
        onFilterChange={(key, value) => setValues((current) => ({ ...current, [key]: value }))}
        onClear={() => {
          setQuery('')
          setValues(defaultFilters)
        }}
        summary={`${rows.length} de ${courses.length}`}
        rows={rows}
        rowKey={(c) => c.id}
        onCreate={() => setForm({})}
        columns={[
          { key: 'name', header: 'Curso', cell: (c) => <span className="font-medium">{c.name}</span> },
          { key: 'club', header: 'Sede', cell: (c) => clubLabel(c.clubId) },
          {
            key: 'dates',
            header: 'Fechas',
            cell: (c) => `${shortDate(c.startsOn)} – ${shortDate(c.endsOn)} · ${dayNames(c.weekdays)}`,
          },
          { key: 'time', header: 'Horario', cell: (c) => `${c.start} · ${c.duration} min` },
          { key: 'teacher', header: 'Profesor', cell: (c) => teacherLabel(c.teacherId) },
          {
            key: 'students',
            header: 'Inscritos',
            align: 'right',
            cell: (c) => {
              const capacity = defaultCapacity[c.category]
              return (
                <Badge tone={c.studentIds.length >= capacity ? 'danger' : 'brand'}>
                  {c.studentIds.length}/{capacity} · {categoryLabels[c.category]}
                </Badge>
              )
            },
          },
          {
            key: 'status',
            header: 'Estado',
            cell: (c) => <ActiveBadge active={c.active} />,
          },
        ]}
        rowActions={(c) => [
          { label: 'Editar', onSelect: () => setForm({ course: c }) },
          {
            label: c.active ? 'Dar de baja' : 'Reactivar',
            onSelect: () => {
              if (c.active) {
                setDeactivating(c)
                return
              }
              actions.setCourseActive(c.id, true)
              toast('Curso reactivado.')
            },
          },
          { label: 'Eliminar', tone: 'danger', onSelect: () => setDeleting(c) },
        ]}
      />
      {form ? (
        <CourseFormDrawer key={form.course?.id ?? 'new'} course={form.course} onClose={() => setForm(null)} />
      ) : null}
      {deleting ? (
        <DeleteDialog
          open
          name={deleting.name}
          sessionIds={sessions
            .filter((s) => s.courseId === deleting.id && s.status === 'pending')
            .map((s) => s.id)}
          blockers={courseDeletionBlockers({
            completedSessions: sessions.filter((s) => s.courseId === deleting.id && s.status === 'completed')
              .length,
          })}
          onClose={() => setDeleting(null)}
          onDelete={() => {
            actions.deleteCourse(deleting.id)
            setDeleting(null)
            toast('Curso eliminado.')
          }}
          onDeactivate={() => {
            actions.setCourseActive(deleting.id, false)
            setDeleting(null)
            toast('Curso dado de baja.')
          }}
        />
      ) : null}
      <ConfirmDialog
        open={deactivating !== null}
        title="Dar de baja el curso"
        description={`Se dará de baja «${deactivating?.name ?? ''}»: se quitarán del calendario sus ${pendingOf(deactivating)} clases pendientes y sus cobros pendientes. Las clases ya terminadas se conservan.`}
        confirmLabel="Dar de baja curso"
        onClose={() => setDeactivating(null)}
        onConfirm={() => {
          if (!deactivating) return
          actions.setCourseActive(deactivating.id, false)
          setDeactivating(null)
          toast('Curso dado de baja. Se quitaron sus clases pendientes y sus cobros.')
        }}
      />
    </>
  )
}
