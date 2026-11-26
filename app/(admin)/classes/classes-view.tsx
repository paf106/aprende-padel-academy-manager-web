'use client'

import { formatDate, plural } from '@/lib/core/format'
import { CalendarX, Plus, UserCheck, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { attendanceLabels, cancellationReasonLabels, classStatusLabels } from '@/lib/core/labels'
import { followingScope } from '@/lib/data/mutations'
import { zonedInstant, type CalendarView, ORG_TIME_ZONE } from '@/lib/core/dates'
import {
  cancellationReasons,
  classStatuses,
  type CancellationReason,
  type StudentLevel,
  type AttendanceStatus,
  type ClassDuration,
} from '@/lib/core/types'
import {
  Calendar,
  type CalendarDraft,
  type CalendarEvent,
  type CalendarTone,
} from '@/components/calendar/calendar'
import { ClassStatusBadge } from '@/components/ds/badge'
import { ConfirmDialog } from '@/components/crud/confirm-dialog'
import { Button } from '@/components/ds/button'
import { Drawer } from '@/components/ds/drawer'
import { MenuButton } from '@/components/ds/menu-button'
import { Dropdown } from '@/components/ds/dropdown'
import { FilterBar, type FilterDef } from '@/components/ds/filter-bar'
import { Badge } from '@/components/ds/badge'
import { Label } from '@/components/ds/input'
import { PageContainer, PageToolbar } from '@/components/ds/page-header'
import { useToast } from '@/components/ds/toast'
import type { SessionInput } from '@/lib/classes/session-schema'
import { useAppData } from '@/lib/data/provider'
import { SessionNote } from './session-note'
import { fetchNoteCount } from '@/lib/db/notes-client'
import { categoryLabels, levelLabels } from '@/lib/core/labels'
import { formatMoney } from '@/lib/core/money'
import { fullName, teacherName, type Session } from '@/lib/data/types'
import { dropInPrice } from '@/lib/payments/extras'
import { Notice } from '@/components/ds/notice'
import dynamic from 'next/dynamic'

// Opened on a click: its code is downloaded then, not with every visit to the page.
const CancelSessionDrawer = dynamic(() =>
  import('./cancel-session-drawer').then((m) => m.CancelSessionDrawer),
)
const SessionFormDrawer = dynamic(() => import('./session-form-drawer').then((m) => m.SessionFormDrawer))

type Attendance = AttendanceStatus
type SessionState = Session & {
  level?: StudentLevel
  attendance: Record<string, Attendance>
  cancelReason?: string
}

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
    studentById,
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
  const [massOpen, setMassOpen] = useState(false)
  const [noteDirty, setNoteDirty] = useState(false)
  const [askDiscard, setAskDiscard] = useState(false)
  const [notesToLose, setNotesToLose] = useState(0)
  const [reason, setReason] = useState<CancellationReason>('rain')
  const [cancelling, setCancelling] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [deleteScope, setDeleteScope] = useState<'one' | 'following'>('one')
  const [resetting, setResetting] = useState<string | null>(null)
  const [confirmFuture, setConfirmFuture] = useState<string | null>(null)
  const [removing, setRemoving] = useState<{ sessionId: string; studentId: string } | null>(null)
  const [removeScope, setRemoveScope] = useState<'one' | 'following'>('one')
  const [massClub, setMassClub] = useState(activeClubs[0]?.id ?? '')
  const [massDate, setMassDate] = useState(today)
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
  // Group members first, then recoveries and single classes, each by name, so rows never jump after saving.
  const orderedAttendees = selected
    ? [...selected.studentIds].sort((a, b) => {
        const guest = Number(Boolean(selected.guests?.[a])) - Number(Boolean(selected.guests?.[b]))
        return guest || studentLabel(a).localeCompare(studentLabel(b), 'es')
      })
    : []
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

  const massTargets = sessions.filter(
    (s) => s.clubId === massClub && s.date === massDate && s.status === 'pending',
  )

  const massCancel = () => {
    const targets = massTargets
    actions.cancelSessions(
      targets.map((target) => target.id),
      reason,
    )
    setMassOpen(false)
    toast(
      targets.length
        ? `${plural(targets.length, 'clase cancelada', 'clases canceladas')}. Los descuentos y la liquidación se recalculan.`
        : 'No hay clases pendientes en esa sede y día.',
    )
  }

  const openMass = (day: string, clubId?: string) => {
    setMassDate(day)
    setMassClub(clubId || club || (activeClubs[0]?.id ?? ''))
    setMassOpen(true)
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

      <Drawer
        open={selected !== null}
        onClose={closeSelected}
        guard={noteDirty}
        title={selected ? sessionTitle(selected) : ''}
        description={
          selected ? `${formatDate(selected.date)} · ${selected.start} · ${selected.duration} min` : undefined
        }
        size="lg"
        headerActions={
          selected ? (
            <MenuButton
              label="Más acciones de la clase"
              actions={[
                {
                  label: `Cancelar todas las clases del día en ${clubById(selected.clubId)?.name ?? 'la sede'}…`,
                  onSelect: () => {
                    if (noteDirty) return setAskDiscard(true)
                    setSelectedId(null)
                    openMass(selected.date, selected.clubId)
                  },
                },
                { label: 'Eliminar clase', tone: 'danger', onSelect: () => setDeleting(selected.id) },
              ]}
            />
          ) : undefined
        }
        footer={
          selected ? (
            selected.status === 'pending' ? (
              <>
                <Button variant="secondary" onClick={() => setCancelling(selected.id)}>
                  Cancelar clase…
                </Button>
                <Button
                  onClick={() => {
                    if (selected.date > today) return setConfirmFuture(selected.id)
                    update(selected.id, { status: 'completed' })
                    toast('Clase marcada como terminada.')
                  }}
                >
                  Marcar terminada
                </Button>
              </>
            ) : (
              <Button variant="secondary" onClick={() => setResetting(selected.id)}>
                Volver a pendiente
              </Button>
            )
          ) : undefined
        }
      >
        {selected ? (
          <div className="grid gap-6 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] md:gap-8">
            <div className="grid content-start gap-6">
              <dl className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-muted-foreground">Estado</dt>
                  <dd className="mt-1">
                    <ClassStatusBadge status={selected.status} />
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Sede</dt>
                  <dd className="mt-1 font-medium">{clubById(selected.clubId)?.name}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Categoría</dt>
                  <dd className="mt-1 font-medium">
                    {categoryLabels[selected.category]} ·{' '}
                    {levelLabels[selected.level ?? groupById(selected.groupId)?.level ?? 'starter']}
                  </dd>
                </div>
                {selected.cancelReason ? (
                  <div>
                    <dt className="text-muted-foreground">Motivo</dt>
                    <dd className="mt-1 font-medium">
                      {cancellationReasonLabels[selected.cancelReason as CancellationReason] ??
                        selected.cancelReason}
                    </dd>
                  </div>
                ) : null}
              </dl>
              <div>
                <Label>Profesor que imparte</Label>
                <Dropdown
                  aria-label="Profesor que imparte"
                  value={selected.teacherId}
                  onChange={(value) => {
                    const previous = selected.teacherId
                    update(selected.id, { teacherId: value })
                    toast('Sustitución registrada: cobra quien imparte la clase.', 'success', {
                      label: 'Deshacer',
                      onClick: () => update(selected.id, { teacherId: previous }),
                    })
                  }}
                  options={teachers
                    .filter((t) => t.active)
                    .map((t) => ({ value: t.id, label: teacherName(t) }))}
                />
              </div>
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-sm font-semibold">Asistencia ({selected.studentIds.length})</h3>
                  {selected.status !== 'cancelled' ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        const previous = selected.attendance
                        update(selected.id, {
                          attendance: Object.fromEntries(selected.studentIds.map((id) => [id, 'present'])),
                        })
                        toast('Asistencia marcada para todos.', 'success', {
                          label: 'Deshacer',
                          onClick: () => update(selected.id, { attendance: previous }),
                        })
                      }}
                    >
                      <UserCheck size={14} aria-hidden="true" />
                      Todos asistieron
                    </Button>
                  ) : null}
                </div>
                <ul className="divide-y divide-border rounded-card border border-border">
                  {orderedAttendees.map((id) => {
                    const student = studentById(id)
                    const value = selected.attendance[id]
                    return (
                      <li key={id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="truncate">{student ? fullName(student) : id}</span>
                          {selected.guests?.[id] === 'drop_in' ? (
                            <Badge tone="warning">
                              Suelta · {formatMoney(dropInPrice(extras, selected.duration))}
                            </Badge>
                          ) : null}
                        </span>
                        <div
                          role="group"
                          aria-label={`Asistencia de ${student?.firstName}`}
                          className="flex gap-1"
                        >
                          {(['present', 'absent'] as const).map((option) => (
                            <button
                              key={option}
                              type="button"
                              disabled={selected.status === 'cancelled'}
                              aria-pressed={value === option}
                              onClick={() =>
                                update(selected.id, { attendance: { ...selected.attendance, [id]: option } })
                              }
                              className={`h-8 cursor-pointer rounded-full px-3 text-xs font-medium disabled:opacity-40 ${value === option ? (option === 'present' ? 'bg-brand text-brand-foreground' : 'bg-danger text-danger-foreground') : 'bg-muted text-muted-foreground'}`}
                            >
                              {option === 'present' ? attendanceLabels.present : attendanceLabels.absent}
                            </button>
                          ))}
                          <button
                            type="button"
                            aria-label={`Quitar a ${student?.firstName ?? 'alumno'} de la clase`}
                            title={
                              selected.kind === 'private' && selected.studentIds.length <= 1
                                ? 'Para quitar al único alumno, elimina la clase'
                                : 'Quitar de la clase'
                            }
                            disabled={selected.kind === 'private' && selected.studentIds.length <= 1}
                            onClick={() => setRemoving({ sessionId: selected.id, studentId: id })}
                            className="grid size-8 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-danger disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <X size={14} aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    )
                  })}
                </ul>
                <p className="mt-2 text-xs text-muted-foreground">
                  Las faltas del alumno se cobran; solo las cancelaciones con descuento se restan de la cuota.
                </p>
              </div>
            </div>
            <div className="content-start">
              <SessionNote key={selected.id} sessionId={selected.id} onDirtyChange={setNoteDirty} />
            </div>
          </div>
        ) : null}
      </Drawer>

      <Drawer
        open={massOpen}
        onClose={() => setMassOpen(false)}
        title="Cancelar un día"
        description="Cancela de una vez todas las clases pendientes de una sede en un día."
        footer={
          <>
            <Button variant="secondary" onClick={() => setMassOpen(false)}>
              Volver
            </Button>
            <Button variant="danger" onClick={massCancel} disabled={massTargets.length === 0}>
              {massTargets.length === 1 ? 'Cancelar 1 clase' : `Cancelar ${massTargets.length} clases`}
            </Button>
          </>
        }
      >
        <div className="grid gap-5">
          <div>
            <Label>Sede</Label>
            <Dropdown
              aria-label="Sede"
              value={massClub}
              onChange={setMassClub}
              options={activeClubs.map((c) => ({ value: c.id, label: c.name }))}
            />
          </div>
          <div>
            <Label htmlFor="mass-date">Día</Label>
            <input
              id="mass-date"
              type="date"
              value={massDate}
              onChange={(e) => setMassDate(e.target.value)}
              className="h-10 w-full rounded-xl border border-input bg-card px-3 text-base sm:text-sm"
            />
          </div>
          <div>
            <Label>Motivo</Label>
            <Dropdown
              aria-label="Motivo"
              value={reason}
              onChange={(v) => setReason(v as CancellationReason)}
              options={cancellationReasons
                .filter((r) => r !== 'no_show')
                .map((r) => ({ value: r, label: cancellationReasonLabels[r] }))}
            />
          </div>
          <Notice live className="font-medium">
            {massTargets.length === 0
              ? 'No hay clases pendientes en esa sede y día.'
              : `Se cancelarán ${massTargets.length} ${massTargets.length === 1 ? 'clase pendiente' : 'clases pendientes'} de ${activeClubs.find((c) => c.id === massClub)?.name ?? 'la sede'} el ${formatDate(massDate)}.`}
          </Notice>
          <Notice>
            Según el motivo, los alumnos reciben un descuento en su cuota. Las clases canceladas no se pagan
            al profesor.
          </Notice>
        </div>
      </Drawer>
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

function deleteDescription(
  sessions: readonly { id: string; date: string; start: string }[],
  charges: readonly { sessionId?: string; amountCents: number }[],
) {
  if (sessions.length === 0) return ''
  const ids = new Set(sessions.map((s) => s.id))
  const linked = charges.filter((c) => c.sessionId && ids.has(c.sessionId))
  const day = (date: string) => formatDate(date)
  const what =
    sessions.length === 1
      ? `la clase del ${day(sessions[0].date)} a las ${sessions[0].start}`
      : `${sessions.length} clases, del ${day(sessions[0].date)} al ${day(sessions[sessions.length - 1].date)}`
  const extra = linked.length
    ? ` y se quitarán ${linked.length} ${linked.length === 1 ? 'cargo' : 'cargos'} (${formatMoney(linked.reduce((sum, c) => sum + c.amountCents, 0))})`
    : ''
  return `Se eliminar${sessions.length === 1 ? 'á' : 'án'} ${what}${extra}. No se puede deshacer.`
}

function removeText(
  session:
    | { date: string; guests?: Record<string, 'drop_in'>; kind?: 'group' | 'private'; courseId?: string }
    | undefined,
  studentId: string | undefined,
  scope: 'one' | 'following',
  following: 'series' | 'group' | null,
  info: { label: (id: string) => string; dropInCents: number },
) {
  if (!session || !studentId) return ''
  const name = info.label(studentId)
  const day = formatDate(session.date)
  if (scope === 'following' && following === 'group') {
    return `${name} saldrá del grupo desde la clase del ${day}. Las clases anteriores no cambian y se le dejará de cobrar desde esa fecha.`
  }
  if (scope === 'following') {
    return `${name} se quitará de la clase del ${day} y de las siguientes de la repetición, con sus cargos.`
  }
  if (session.guests?.[studentId]) {
    return `Se quitará a ${name} de la clase del ${day} y se borrará su cargo de ${formatMoney(info.dropInCents)}.`
  }
  if (session.kind === 'private') {
    return `Se quitará a ${name} de la clase particular del ${day}. Se recalcula el precio de la otra persona.`
  }
  if (session.courseId) {
    return `Se quitará a ${name} de la clase del ${day}. El curso se paga una vez, así que el precio no cambia; para desinscribirlo, edita el curso.`
  }
  return `Se quitará a ${name} de la clase del ${day}. Ese mes se le cobrará una clase menos.`
}
