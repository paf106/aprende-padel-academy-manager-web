'use client'

import { DeleteSessionDialog } from './delete-session-dialog'
import { RemoveStudentDialog } from './remove-student-dialog'
import { formatDate } from '@/lib/core/format'
import { CalendarX, Plus } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { classStatusLabels } from '@/lib/core/labels'
import { attendanceOf, sessionTitle } from '@/lib/classes/sessions'
import { zonedInstant, type CalendarView, ORG_TIME_ZONE } from '@/lib/core/dates'
import { type ClassDuration } from '@/lib/core/types'
import {
  Calendar,
  type CalendarDraft,
  type CalendarEvent,
  type CalendarTone,
} from '@/components/calendar/calendar'
import { ConfirmDialog } from '@/components/crud/confirm-dialog'
import { Button } from '@/components/ds/button'
import { FilterBar } from '@/components/ds/filter-bar'
import { rememberManyInUrl } from '@/lib/ui/url-state'
import { classFilters } from '@/app/(admin)/classes/class-filters'
import { PageContainer, PageToolbar } from '@/components/ds/page-header'
import { useToast } from '@/components/ds/toast'
import type { SessionInput } from '@/lib/classes/session-schema'
import { useAppData } from '@/lib/data/provider'
import { MassCancelDrawer } from './mass-cancel-drawer'
import { SessionDetailDrawer, type SessionState } from './session-detail-drawer'
import type { Session } from '@/lib/data/types'
import { cancellationSummary, reasonOf } from '@/lib/payments/cancellation-policy'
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
    courses,
    actions,
  } = useAppData()
  const sessions = useMemo<SessionState[]>(
    () =>
      storedSessions.map((s) => ({
        ...s,
        attendance: Object.fromEntries(s.studentIds.map((id) => [id, attendanceOf(s, id)])),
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
  const [cancelling, setCancelling] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [resetting, setResetting] = useState<string | null>(null)
  const [confirmFuture, setConfirmFuture] = useState<string | null>(null)
  const [removing, setRemoving] = useState<{ sessionId: string; studentId: string } | null>(null)
  const [newSlot, setNewSlot] = useState<{ date: string; start: string; duration: ClassDuration } | null>(
    null,
  )
  const [draft, setDraft] = useState<CalendarDraft | null>(null)

  // Date, view, filters and the open class live in the address, so a reload or a shared link brings you back here.
  useEffect(() => {
    rememberManyInUrl({
      date: date === today ? null : date,
      view: chosenView,
      club,
      teacher,
      status,
      category,
      session: selectedId,
    })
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
  const titleOf = useCallback((s: Session) => sessionTitle(s, { groups, courses }), [groups, courses])
  const events: CalendarEvent[] = useMemo(
    () =>
      filtered.map((s) => {
        const start = zonedInstant(s.date, s.start, ORG_TIME_ZONE)
        const end = new Date(start.getTime() + s.duration * 60_000)
        return {
          id: s.id,
          title: titleOf(s),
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
    [filtered, titleOf, clubById, teacherLabel],
  )
  const selected = sessions.find((s) => s.id === selectedId) ?? null
  const closeSelected = () => (noteDirty ? setAskDiscard(true) : setSelectedId(null))
  const filters = classFilters(activeClubs, teachers)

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
      {view === 'day' && !filtered.some((s) => s.date === date) ? (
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
        title={selected ? titleOf(selected) : ''}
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
      {removing ? (
        <RemoveStudentDialog
          sessionId={removing.sessionId}
          studentId={removing.studentId}
          onClose={() => setRemoving(null)}
        />
      ) : null}
      {deleting ? (
        <DeleteSessionDialog
          sessionId={deleting}
          onClose={() => setDeleting(null)}
          onDeleted={() => {
            setDeleting(null)
            setSelectedId(null)
          }}
        />
      ) : null}
      {cancelling ? (
        <CancelSessionDrawer
          studentIds={sessions.find((s) => s.id === cancelling)?.studentIds ?? []}
          onClose={() => setCancelling(null)}
          onConfirm={(cancelReason, credited) => {
            actions.cancelSessions([cancelling], cancelReason, credited)
            setCancelling(null)
            toast(`Clase cancelada. ${cancellationSummary(reasonOf(cancelReason))}`)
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
