'use client'

import { formatDate } from '@/lib/core/format'
import { CalendarX, Plus } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { classStatusLabels } from '@/lib/core/labels'
import { followingScope } from '@/lib/data/mutations'
import { zonedInstant, type CalendarView, ORG_TIME_ZONE } from '@/lib/core/dates'
import { classStatuses, type ClassDuration } from '@/lib/core/types'
import {
  Calendar,
  type CalendarDraft,
  type CalendarEvent,
  type CalendarTone,
} from '@/components/calendar/calendar'
import { ConfirmDialog } from '@/components/crud/confirm-dialog'
import { Button } from '@/components/ds/button'
import { FilterBar, type FilterDef } from '@/components/ds/filter-bar'
import { PageContainer, PageToolbar } from '@/components/ds/page-header'
import { useToast } from '@/components/ds/toast'
import type { SessionInput } from '@/lib/classes/session-schema'
import { useAppData } from '@/lib/data/provider'
import { deleteDescription, removeText } from './copy'
import { MassCancelDrawer } from './mass-cancel-drawer'
import { SessionDetailDrawer, type SessionState } from './session-detail-drawer'
import { fetchNoteCount } from '@/lib/db/notes-client'
import { categoryLabels } from '@/lib/core/labels'
import { teacherName, type Session } from '@/lib/data/types'
import { dropInPrice } from '@/lib/payments/extras'
import { Notice } from '@/components/ds/notice'
import dynamic from 'next/dynamic'

// Opened on a click: its code is downloaded then, not with every visit to the page.
const CancelSessionDrawer = dynamic(() =>
  import('./cancel-session-drawer').then((m) => m.CancelSessionDrawer),
)
const SessionFormDrawer = dynamic(() => import('./session-form-drawer').then((m) => m.SessionFormDrawer))

const clubTone: Record<string, CalendarTone> = {
  brand: 'brand',
  info: 'info',
  warning: 'warning',
  danger: 'danger',
  teal: 'teal',
  indigo: 'indigo',
  pink: 'pink',
  slate: 'slate',
}
const defaultFilters = { club: '', teacher: '', status: '', category: '' }

const phoneQuery = '(max-width: 639px)'
const subscribePhone = (notify: () => void) => {
  const query = window.matchMedia(phoneQuery)
  query.addEventListener('change', notify)
  return () => query.removeEventListener('change', notify)
}
const readPhone = () => window.matchMedia(phoneQuery).matches

export type ClassesInitial = {
  date?: string
  view?: CalendarView
  session?: string
  club: string
  teacher: string
  status: string
  category: string
}

export function ClassesView({ today, initial }: { today: string; initial?: ClassesInitial }) {
  const toast = useToast()
  const {
    teachers,
    teacherLabel,
    sessions: storedSessions,
    activeClubs,
    clubById,
    groups,
    groupById,
    studentLabel,
    courses,
    extras,
    extraCharges,
    actions,
  } = useAppData()
  const sessions = useMemo<SessionState[]>(
    () =>
      storedSessions.map((s) => ({
        ...s,
        attendance:
          s.attendance ??
          Object.fromEntries(
            s.studentIds.map((id) => [id, s.status === 'completed' ? 'present' : 'unmarked']),
          ),
      })),
    [storedSessions],
  )
  const [date, setDate] = useState(initial?.date ?? today)
  const [chosenView, setView] = useState<CalendarView | null>(initial?.view ?? null)
  const isPhone = useSyncExternalStore(subscribePhone, readPhone, () => false)
  const view: CalendarView = chosenView ?? (isPhone ? 'day' : 'week')
  const [filterValues, setFilterValues] = useState({
    club: initial?.club ?? '',
    teacher: initial?.teacher ?? '',
    status: initial?.status ?? '',
    category: initial?.category ?? '',
  })
  const { club, teacher, status, category } = filterValues
  const [selectedId, setSelectedId] = useState<string | null>(initial?.session ?? null)
  const [mass, setMass] = useState<{ date: string; clubId: string } | null>(null)
  const [noteDirty, setNoteDirty] = useState(false)
  const [askDiscard, setAskDiscard] = useState(false)
  const [notesToLose, setNotesToLose] = useState(0)
  const [cancelling, setCancelling] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [deleteScope, setDeleteScope] = useState<'one' | 'following'>('one')
  const [resetting, setResetting] = useState<string | null>(null)
  const [confirmFuture, setConfirmFuture] = useState<string | null>(null)
  const [removing, setRemoving] = useState<{ sessionId: string; studentId: string } | null>(null)
  const [removeScope, setRemoveScope] = useState<'one' | 'following'>('one')
  const [newSlot, setNewSlot] = useState<{ date: string; start: string; duration: ClassDuration } | null>(
    null,
  )
  const [draft, setDraft] = useState<CalendarDraft | null>(null)

  // Date, view, filters and the open class live in the address, so a reload or a shared link brings you back here.
  useEffect(() => {
    const url = new URL(window.location.href)
    const set = (key: string, value: string | null) =>
      value ? url.searchParams.set(key, value) : url.searchParams.delete(key)
    set('date', date === today ? null : date)
    set('view', chosenView)
    set('club', club)
    set('teacher', teacher)
    set('status', status)
    set('category', category)
    set('session', selectedId)
    window.history.replaceState(null, '', url)
  }, [date, today, chosenView, club, teacher, status, category, selectedId])

  const filtered = useMemo(
    () =>
      sessions.filter(
        (s) =>
          (!club || s.clubId === club) &&
          (!teacher || s.teacherId === teacher) &&
          (!status || s.status === status) &&
          (!category || s.category === category),
      ),
    [sessions, club, teacher, status, category],
  )
  const sessionTitle = useCallback(
    (s: Session) =>
      s.kind === 'private'
        ? 'Clase particular'
        : s.courseId
          ? (courses.find((c) => c.id === s.courseId)?.name ?? 'Curso')
          : (groupById(s.groupId)?.name ?? 'Clase libre'),
    [courses, groupById],
  )
  const events: CalendarEvent[] = useMemo(
    () =>
      filtered.map((s) => {
        const start = zonedInstant(s.date, s.start, ORG_TIME_ZONE)
        const end = new Date(start.getTime() + s.duration * 60_000)
        return {
          id: s.id,
          title: sessionTitle(s),
          subtitle: `${clubById(s.clubId)?.name} · ${teacherLabel(s.teacherId)}`,
          startsAt: start.toISOString(),
          endsAt: end.toISOString(),
          tone:
            s.status === 'cancelled'
              ? 'danger'
              : s.status === 'completed'
                ? 'neutral'
                : clubTone[clubById(s.clubId)?.color ?? 'brand'],
          muted: s.status === 'cancelled',
          statusLabel: classStatusLabels[s.status],
        }
      }),
    [filtered, sessionTitle, clubById, teacherLabel],
  )
  const selected = sessions.find((s) => s.id === selectedId) ?? null
  const removingSession = removing ? sessions.find((s) => s.id === removing.sessionId) : undefined
  const removeFollowing =
    removing && removingSession ? followingScope(groups, removingSession, removing.studentId) : null
  const removeDescription = removeText(removingSession, removing?.studentId, removeScope, removeFollowing, {
    label: studentLabel,
    dropInCents: removingSession ? dropInPrice(extras, removingSession.duration) : 0,
  })
  const deletingSession = sessions.find((s) => s.id === deleting)
  const closeSelected = () => (noteDirty ? setAskDiscard(true) : setSelectedId(null))
  const deletedSessions = !deletingSession
    ? []
    : deleteScope === 'following' && deletingSession.seriesId
      ? sessions
          .filter((s) => s.seriesId === deletingSession.seriesId && s.date >= deletingSession.date)
          .sort((a, b) => a.date.localeCompare(b.date))
      : [deletingSession]
  const deletedIds = deletedSessions.map((s) => s.id).join(',')
  useEffect(() => {
    let current = true
    if (!deletedIds) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- nothing to delete: no notes would be lost
      setNotesToLose(0)
      return
    }
    void fetchNoteCount(deletedIds.split(',')).then((count) => current && setNotesToLose(count))
    return () => {
      current = false
    }
  }, [deletedIds])
  const filters: FilterDef[] = [
    {
      key: 'club',
      label: 'Sede',
      allLabel: 'Todas las sedes',
      options: activeClubs.map((c) => ({ value: c.id, label: c.name })),
    },
    {
      key: 'teacher',
      label: 'Profesor',
      allLabel: 'Todos los profesores',
      options: teachers.filter((t) => t.active).map((t) => ({ value: t.id, label: teacherName(t) })),
    },
    {
      key: 'status',
      label: 'Estado',
      allLabel: 'Todos los estados',
      options: classStatuses.map((s) => ({ value: s, label: classStatusLabels[s] })),
    },
    {
      key: 'category',
      label: 'Categoría',
      allLabel: 'Todas las categorías',
      options: [
        { value: 'adult', label: categoryLabels.adult },
        { value: 'child', label: categoryLabels.child },
      ],
    },
  ]

  const update = (id: string, patch: Partial<SessionState>) => actions.updateSession(id, patch)

  const openMass = (day: string, clubId?: string) => {
    setMass({ date: day, clubId: clubId || club || (activeClubs[0]?.id ?? '') })
  }

  const openNew = (day: string, start: string | null, duration: ClassDuration = 60) => {
    setSelectedId(null)
    setNewSlot({ date: day, start: start ?? '19:00', duration })
  }

  const closeNew = () => {
    setNewSlot(null)
    setDraft(null)
  }

  const createSession = (input: SessionInput, repeat: boolean) => {
    actions.addSessionSeries(
      {
        id: crypto.randomUUID(),
        groupId: input.groupId,
        kind: input.kind,
        clubId: input.clubId,
        teacherId: input.teacherId,
        date: input.date,
        start: input.start,
        duration: input.duration,
        category: input.category,
        level: input.level,
        status: 'pending',
        manual: true,
        studentIds: input.studentIds,
        attendance: Object.fromEntries(input.studentIds.map((studentId) => [studentId, 'unmarked'])),
      },
      repeat,
    )
    closeNew()
    toast(
      repeat
        ? 'Clase creada y repetida cada semana hasta fin de temporada.'
        : input.kind === 'private'
          ? 'Clase particular creada. El importe se suma al cobro de cada alumno.'
          : 'Clase creada.',
    )
  }

  return (
    <PageContainer fill>
      <PageToolbar
        title="Clases"
        actions={
          <>
            <Button variant="secondary" onClick={() => openMass(date)} aria-label="Cancelar un día">
              <CalendarX size={16} aria-hidden="true" />
              <span className="hidden sm:inline">Cancelar un día</span>
            </Button>
            <Button onClick={() => openNew(date, null)}>
              <Plus size={16} aria-hidden="true" />
              <span className="hidden sm:inline">Nueva clase</span>
              <span className="sm:hidden">Nueva</span>
            </Button>
          </>
        }
      >
        <FilterBar
          filters={filters}
          values={filterValues}
          onChange={(key, value) => setFilterValues((current) => ({ ...current, [key]: value }))}
          onClear={() => setFilterValues(defaultFilters)}
        />
      </PageToolbar>
      {view === 'day' && !events.some((e) => e.startsAt.startsWith(date)) ? (
        <Notice live>
          No hay clases el {formatDate(date)}
          {club || teacher || status || category ? ' con estos filtros' : ''}.
        </Notice>
      ) : null}
      <Calendar
        events={events}
        date={date}
        today={today}
        view={view}
        onDateChange={setDate}
        onViewChange={setView}
        selectedId={selectedId}
        onEventClick={(event) => setSelectedId(event.id)}
        draft={draft}
        onSlotSelect={(slot) => openNew(slot.date, slot.start, slot.duration)}
        onDaySelect={(day) => openNew(day, null)}
      />

      <SessionDetailDrawer
        selected={selected}
        title={selected ? sessionTitle(selected) : ''}
        today={today}
        noteDirty={noteDirty}
        onNoteDirtyChange={setNoteDirty}
        onClose={closeSelected}
        onCancelDay={() => {
          if (!selected) return
          if (noteDirty) return setAskDiscard(true)
          setSelectedId(null)
          openMass(selected.date, selected.clubId)
        }}
        onCancel={setCancelling}
        onDelete={setDeleting}
        onReset={setResetting}
        onCompleteFuture={setConfirmFuture}
        onRemoveStudent={(sessionId, studentId) => setRemoving({ sessionId, studentId })}
      />

      {mass ? (
        <MassCancelDrawer
          key={`${mass.date}-${mass.clubId}`}
          initial={mass}
          sessions={sessions}
          onClose={() => setMass(null)}
        />
      ) : null}
      <ConfirmDialog
        open={confirmFuture !== null}
        title="Marcar como terminada"
        description={`Esta clase es el ${formatDate(sessions.find((s) => s.id === confirmFuture)?.date ?? '')} y todavía no ha llegado. ¿Marcarla como terminada? Contará para la liquidación del profesor.`}
        confirmLabel="Marcar terminada"
        tone="primary"
        onClose={() => setConfirmFuture(null)}
        onConfirm={() => {
          if (!confirmFuture) return
          update(confirmFuture, { status: 'completed' })
          setConfirmFuture(null)
          toast('Clase marcada como terminada.')
        }}
      />
      <ConfirmDialog
        open={resetting !== null}
        title="Volver a pendiente"
        description="La clase volverá a estar pendiente. Se recalculan las cuotas y el pago al profesor; la asistencia marcada se mantiene."
        confirmLabel="Volver a pendiente"
        tone="primary"
        onClose={() => setResetting(null)}
        onConfirm={() => {
          if (!resetting) return
          actions.resetSession(resetting)
          setResetting(null)
          toast('La clase vuelve a estar pendiente.')
        }}
      />
      <ConfirmDialog
        open={askDiscard}
        title="Notas sin guardar"
        description="Has escrito una nota que todavía no se ha guardado. Si sales, se perderá."
        confirmLabel="Salir sin guardar"
        onClose={() => setAskDiscard(false)}
        onConfirm={() => {
          setAskDiscard(false)
          setNoteDirty(false)
          setSelectedId(null)
        }}
      />
      <ConfirmDialog
        open={removing !== null}
        title="Quitar alumno de la clase"
        description={removeDescription}
        confirmLabel="Quitar"
        onClose={() => {
          setRemoving(null)
          setRemoveScope('one')
        }}
        onConfirm={() => {
          if (!removing) return
          actions.removeStudentFromSession(removing.sessionId, removing.studentId, removeScope)
          toast(
            `${studentLabel(removing.studentId)} ya no está en ${removeScope === 'following' ? 'estas clases' : 'esta clase'}.`,
          )
          setRemoving(null)
          setRemoveScope('one')
        }}
      >
        {removeFollowing ? (
          <fieldset className="mt-4 grid gap-2 text-sm">
            <legend className="sr-only">De qué clases quitarlo</legend>
            {(
              [
                ['one', 'Solo de esta clase'],
                [
                  'following',
                  removeFollowing === 'group'
                    ? 'De esta y las siguientes (sale del grupo desde esta fecha)'
                    : 'De esta y las siguientes de la repetición',
                ],
              ] as const
            ).map(([value, label]) => (
              <label key={value} className="flex cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name="remove-scope"
                  className="size-4 accent-[var(--brand)]"
                  checked={removeScope === value}
                  onChange={() => setRemoveScope(value)}
                />
                {label}
              </label>
            ))}
          </fieldset>
        ) : null}
      </ConfirmDialog>
      <ConfirmDialog
        open={deleting !== null}
        title="Eliminar clase"
        description={`${deleteDescription(deletedSessions, extraCharges)}${notesToLose > 0 ? ` ${notesToLose === 1 ? 'Se perderá 1 nota de clase.' : `Se perderán ${notesToLose} notas de clase.`}` : ''}`}
        confirmLabel={deletedSessions.length > 1 ? 'Eliminar clases' : 'Eliminar'}
        onClose={() => {
          setDeleting(null)
          setDeleteScope('one')
        }}
        onConfirm={() => {
          if (!deleting) return
          actions.deleteSession(deleting, deleteScope)
          setDeleting(null)
          setDeleteScope('one')
          setSelectedId(null)
          toast(
            deletedSessions.length > 1 ? `${deletedSessions.length} clases eliminadas.` : 'Clase eliminada.',
          )
        }}
      >
        {deletingSession?.seriesId ? (
          <fieldset className="mt-4 grid gap-2 text-sm">
            <legend className="sr-only">Qué clases eliminar</legend>
            {(
              [
                ['one', 'Solo esta clase'],
                ['following', 'Esta y las siguientes de la repetición'],
              ] as const
            ).map(([value, label]) => (
              <label key={value} className="flex cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name="delete-scope"
                  className="size-4 accent-[var(--brand)]"
                  checked={deleteScope === value}
                  onChange={() => setDeleteScope(value)}
                />
                {label}
              </label>
            ))}
          </fieldset>
        ) : null}
      </ConfirmDialog>
      {cancelling ? (
        <CancelSessionDrawer
          studentIds={sessions.find((s) => s.id === cancelling)?.studentIds ?? []}
          onClose={() => setCancelling(null)}
          onConfirm={(cancelReason, credited) => {
            actions.cancelSessions([cancelling], cancelReason, credited)
            setCancelling(null)
            toast(
              cancelReason === 'no_show'
                ? 'Clase cancelada. Se cobra a los alumnos y se paga al profesor.'
                : 'Clase cancelada. No se paga al profesor y los descuentos se recalculan.',
            )
          }}
        />
      ) : null}
      {newSlot ? (
        <SessionFormDrawer
          initial={newSlot}
          defaultClubId={club}
          existing={sessions}
          onDraftChange={setDraft}
          onCreate={createSession}
          onClose={closeNew}
        />
      ) : null}
    </PageContainer>
  )
}
