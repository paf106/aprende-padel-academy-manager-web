'use client'

import { UserCheck, X } from 'lucide-react'
import { Badge, ClassStatusBadge } from '@/components/ds/badge'
import { Button } from '@/components/ds/button'
import { Drawer } from '@/components/ds/drawer'
import { Dropdown } from '@/components/ds/dropdown'
import { Label } from '@/components/ds/input'
import { ActionsMenu } from '@/components/ds/actions-menu'
import { useToast } from '@/components/ds/toast'
import { formatDate } from '@/lib/core/format'
import { attendanceLabels, cancellationReasonLabels, categoryLabels, levelLabels } from '@/lib/core/labels'
import { formatMoney } from '@/lib/core/money'
import type { AttendanceStatus, CancellationReason } from '@/lib/core/types'
import { useAppData } from '@/lib/data/provider'
import { fullName, teacherName, type Session } from '@/lib/data/types'
import { dropInPrice } from '@/lib/payments/extras'
import { SessionNote } from './session-note'

/** A class with the attendance of every student filled in (a finished class counts them as present). */
export type SessionState = Session & { attendance: Record<string, AttendanceStatus> }

/** The class that was clicked on the calendar: who is in it, who came, who teaches it, its note and what can be done. */
export function SessionDetailDrawer({
  selected,
  title,
  today,
  noteDirty,
  onNoteDirtyChange,
  onClose,
  onCancelDay,
  onCancel,
  onDelete,
  onReset,
  onCompleteFuture,
  onRemoveStudent,
}: {
  selected: SessionState | null
  title: string
  today: string
  noteDirty: boolean
  onNoteDirtyChange: (dirty: boolean) => void
  onClose: () => void
  /** "Cancel every class of the day in this club". */
  onCancelDay: () => void
  onCancel: (sessionId: string) => void
  onDelete: (sessionId: string) => void
  onReset: (sessionId: string) => void
  /** Finishing a class that has not been given yet needs a confirmation. */
  onCompleteFuture: (sessionId: string) => void
  onRemoveStudent: (sessionId: string, studentId: string) => void
}) {
  const toast = useToast()
  const { teachers, clubById, groupById, studentById, studentLabel, extras, actions } = useAppData()
  const update = (id: string, patch: Partial<SessionState>) => actions.updateSession(id, patch)
  // Group members first, then recoveries and single classes, each by name, so rows never jump after saving.
  const orderedAttendees = selected
    ? [...selected.studentIds].sort((a, b) => {
        const guest = Number(Boolean(selected.guests?.[a])) - Number(Boolean(selected.guests?.[b]))
        return guest || studentLabel(a).localeCompare(studentLabel(b), 'es')
      })
    : []

  return (
    <Drawer
      open={selected !== null}
      onClose={onClose}
      guard={noteDirty}
      title={selected ? title : ''}
      description={
        selected ? `${formatDate(selected.date)} · ${selected.start} · ${selected.duration} min` : undefined
      }
      size="lg"
      headerActions={
        selected ? (
          <ActionsMenu
            label="Más acciones de la clase"
            actions={[
              {
                label: `Cancelar todas las clases del día en ${clubById(selected.clubId)?.name ?? 'la sede'}…`,
                onSelect: onCancelDay,
              },
              { label: 'Eliminar clase', tone: 'danger', onSelect: () => onDelete(selected.id) },
            ]}
          />
        ) : undefined
      }
      footer={
        selected ? (
          selected.status === 'pending' ? (
            <>
              <Button variant="secondary" onClick={() => onCancel(selected.id)}>
                Cancelar clase…
              </Button>
              <Button
                onClick={() => {
                  if (selected.date > today) return onCompleteFuture(selected.id)
                  update(selected.id, { status: 'completed' })
                  toast('Clase marcada como terminada.')
                }}
              >
                Marcar terminada
              </Button>
            </>
          ) : (
            <Button variant="secondary" onClick={() => onReset(selected.id)}>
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
                            className={`h-8 max-sm:h-11 cursor-pointer rounded-full px-3 text-xs max-sm:text-sm font-medium disabled:opacity-40 ${value === option ? (option === 'present' ? 'bg-brand text-brand-foreground' : 'bg-danger text-danger-foreground') : 'bg-muted text-muted-foreground'}`}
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
                          onClick={() => onRemoveStudent(selected.id, id)}
                          className="grid size-8 max-sm:size-11 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-danger disabled:cursor-not-allowed disabled:opacity-40"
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
            <SessionNote key={selected.id} sessionId={selected.id} onDirtyChange={onNoteDirtyChange} />
          </div>
        </div>
      ) : null}
    </Drawer>
  )
}
