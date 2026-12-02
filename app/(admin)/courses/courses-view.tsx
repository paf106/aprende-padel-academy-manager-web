'use client'

import { CalendarRange } from 'lucide-react'
import { useState } from 'react'
import { ConfirmDialog } from '@/components/crud/confirm-dialog'
import { DeleteDialog } from '@/components/crud/delete-dialog'
import { EntityList } from '@/components/crud/entity-list'
import { useEntityFilters } from '@/components/crud/use-entity-filters'
import { clubFilter, matchesState, stateFilter, teacherFilter } from '@/components/crud/filters'
import { Badge, ActiveBadge } from '@/components/ds/badge'
import { useToast } from '@/components/ds/toast'
import { defaultCapacity } from '@/lib/classes/capacity'
import { courseDeletionBlockers, courseUsage } from '@/lib/classes/course-schema'
import { categoryLabels } from '@/lib/core/labels'
import { type Course } from '@/lib/data/types'
import { useAppData } from '@/lib/data/provider'
import { WEEKDAY_OPTIONS } from '@/lib/classes/weekdays'
import dynamic from 'next/dynamic'

// Opened on a click: its code is downloaded then, not with every visit to the page.
const CourseFormDrawer = dynamic(() => import('./course-form-drawer').then((m) => m.CourseFormDrawer))

const defaultFilters = { club: '', teacher: '', state: 'active' }

const dayNames = (weekdays: number[]) =>
  weekdays.map((d) => WEEKDAY_OPTIONS[d - 1]?.label.slice(0, 3)).join(', ')
const shortDate = (date: string) => date.split('-').reverse().slice(0, 2).join('/')

export function CoursesView() {
  const toast = useToast()
  const { courses, sessions, teachers, activeClubs, clubLabel, teacherLabel, actions } = useAppData()
  const [form, setForm] = useState<{ course?: Course } | null>(null)
  const [deleting, setDeleting] = useState<Course | null>(null)
  const [deactivating, setDeactivating] = useState<Course | null>(null)
  const { query, setQuery, values, rows, onFilterChange, onClear } = useEntityFilters(
    courses,
    defaultFilters,
    {
      text: (c) => c.name,
      match: (c, v) =>
        (!v.club || c.clubId === v.club) &&
        (!v.teacher || c.teacherId === v.teacher) &&
        matchesState(v.state, c.active),
    },
  )
  const pendingOf = (c: Course | null) =>
    c ? sessions.filter((s) => s.courseId === c.id && s.status === 'pending').length : 0
  const filters = [clubFilter(activeClubs), teacherFilter(teachers), stateFilter()]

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
        onFilterChange={onFilterChange}
        onClear={onClear}
        summary={`${rows.length} de ${courses.length}`}
        rows={rows}
        rowKey={(c) => c.id}
        rowName={(c) => c.name}
        onCreate={() => setForm({})}
        columns={[
          { key: 'name', header: 'Curso', cell: (c) => <span className="font-medium">{c.name}</span> },
          { key: 'club', hideOnPhone: true, header: 'Sede', cell: (c) => clubLabel(c.clubId) },
          {
            key: 'dates',
            header: 'Fechas',
            cell: (c) => `${shortDate(c.startsOn)} – ${shortDate(c.endsOn)} · ${dayNames(c.weekdays)}`,
          },
          {
            key: 'time',
            hideOnPhone: true,
            header: 'Horario',
            cell: (c) => `${c.start} · ${c.duration} min`,
          },
          { key: 'teacher', hideOnPhone: true, header: 'Profesor', cell: (c) => teacherLabel(c.teacherId) },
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
          blockers={courseDeletionBlockers(courseUsage({ sessions }, deleting.id))}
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
