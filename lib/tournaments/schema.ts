import { z } from 'zod'
import { isOwnStorageUrl } from '@/lib/core/image'
import { dateField, timeField } from '@/lib/core/validation'
import { tournamentFormats, tournamentKinds } from '@/lib/tournaments/types'

const isoDate = dateField()
const time = timeField('Hora no válida (HH:MM)')

export const TITLE_MAX = 120
export const RULES_MAX = 4000

const base = z.object({
  clubId: z.uuid('Elige la sede'),
  kind: z.enum(tournamentKinds),
  format: z.enum(tournamentFormats),
  title: z.string().trim().min(1, 'Indica el título').max(TITLE_MAX, `Máximo ${TITLE_MAX} caracteres`),
  rules: z.string().max(RULES_MAX, `Máximo ${RULES_MAX} caracteres`),
  date: isoDate,
  startTime: time,
  endDate: isoDate.nullable(),
  deadlineDate: isoDate,
  deadlineTime: time,
  priceCents: z
    .number()
    .int('Indica un importe válido')
    .min(0, 'El precio no puede ser negativo')
    .max(100_000),
  minParticipants: z.number().int('Indica un número entero').min(0, 'No puede ser negativo').max(500),
  maxParticipants: z.number().int('Indica un número entero').min(1, 'Debe haber al menos 1 plaza').max(500),
  poster: z.string().max(500),
})

export type TournamentInput = z.infer<typeof base>

/** The rules that need several fields at once. Messages are in Spanish: they reach the form. */
function refine(value: TournamentInput, context: z.RefinementCtx) {
  const add = (path: keyof TournamentInput, message: string) =>
    context.addIssue({ code: 'custom', path: [path], message })
  if (value.minParticipants > value.maxParticipants)
    add('minParticipants', 'El mínimo no puede superar al máximo')
  if (value.format === 'pairs' && value.maxParticipants < 2)
    add('maxParticipants', 'Por parejas hacen falta al menos 2 plazas')
  if (value.kind === 'league') {
    if (!value.endDate) add('endDate', 'Indica cuándo termina la liga')
    else if (value.endDate < value.date) add('endDate', 'No puede ser anterior al inicio')
  } else if (value.endDate) {
    add('endDate', 'Solo las ligas duran varios días')
  }
  if (
    value.deadlineDate > value.date ||
    (value.deadlineDate === value.date && value.deadlineTime > value.startTime)
  ) {
    add('deadlineDate', 'El plazo debe terminar antes de que empiece')
  }
  if (value.poster && !isOwnStorageUrl(value.poster, 'tournament-posters'))
    add('poster', 'El cartel no es válido')
}

export const tournamentSchema = base.superRefine(refine)
/** For PATCH: every field is optional, and the merged result is validated with the same rules. */
export const tournamentPatchSchema = base.partial()
export function validateMerged(current: TournamentInput, patch: Partial<TournamentInput>) {
  return tournamentSchema.safeParse({ ...current, ...patch })
}

export const emptyTournamentInput: Omit<TournamentInput, 'clubId' | 'date' | 'deadlineDate'> = {
  kind: 'tournament',
  format: 'pairs',
  title: '',
  rules: '',
  startTime: '18:00',
  endDate: null,
  deadlineTime: '20:00',
  priceCents: 0,
  minParticipants: 4,
  maxParticipants: 16,
  poster: '',
}

export const playerInput = z
  .object({
    studentId: z.uuid().optional(),
    guestName: z.string().trim().min(1).max(120).optional(),
    guestPhone: z.string().trim().max(24).optional(),
  })
  .refine((p) => Boolean(p.studentId) !== Boolean(p.guestName), 'Indica un alumno o el nombre de una persona')
export type PlayerInput = z.infer<typeof playerInput>
