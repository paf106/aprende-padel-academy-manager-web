import { z } from 'zod'
import { addDays } from '@/lib/core/calendar-nav'
import { isIsoDate, isMonth } from '@/lib/core/dates'
import { cancellationReasons, paymentMethods } from '@/lib/core/types'
import { oldestMonth } from '@/lib/api/context'
import { ApiProblem } from '@/lib/api/problem'

export const uuid = z.uuid()
export const isoDate = z
  .string()
  .refine(isIsoDate, 'Fecha no válida (AAAA-MM-DD)')
  .describe('Fecha AAAA-MM-DD.')
export const month = z.string().refine(isMonth, 'Mes no válido (AAAA-MM)').describe('Mes AAAA-MM.')

export const idParam = z.object({ id: uuid })

export const paymentMethod = z.enum(paymentMethods)
export const attendanceStatus = z.enum(['unmarked', 'present', 'absent'])
export const classStatus = z.enum(['pending', 'completed', 'cancelled'])

/** Money is always an integer number of cents; the currency is EUR. */
export const cents = z.number().int().describe('Importe en céntimos de euro.')

/** The data of the app is kept in memory for a window of months: older months would look empty, so they are refused. */
export function assertMonthInRange(value: string, now: string) {
  if (value < oldestMonth(now)) {
    throw new ApiProblem(422, 'month_out_of_range', `Solo hay datos desde ${oldestMonth(now)}.`)
  }
}

export const MAX_RANGE_DAYS = 400

/** `from` and `to` with defaults (a month back, two ahead) and a maximum span. */
export function resolveRange(query: { from?: string; to?: string }, now: string) {
  const from = query.from ?? addDays(now, -30)
  const to = query.to ?? addDays(now, 60)
  if (to < from) throw new ApiProblem(422, 'invalid_range', '`to` no puede ser anterior a `from`.')
  if (addDays(from, MAX_RANGE_DAYS) < to) {
    throw new ApiProblem(422, 'range_too_large', `El rango no puede superar ${MAX_RANGE_DAYS} días.`)
  }
  assertMonthInRange(from.slice(0, 7), now)
  return { from, to }
}

export const cancellationBody = z.object({
  reason: z.enum(cancellationReasons).describe('Motivo de la cancelación.'),
  creditedStudentIds: z
    .array(uuid)
    .max(10)
    .optional()
    .describe('Con `single_attendee`: el alumno que sí podía asistir.'),
})

export const classPatchBody = z.discriminatedUnion('status', [
  z.object({ status: z.literal('completed') }),
  z.object({ status: z.literal('pending') }),
  z.object({ status: z.literal('cancelled'), cancellation: cancellationBody }),
])

// Response shapes, used for the documentation (OpenAPI) of the answers.
export const classCard = z.object({
  id: uuid,
  date: isoDate,
  start: z.string().describe('Hora local de la sede, HH:MM.'),
  duration: z.number().int().describe('Duración en minutos.'),
  status: classStatus,
  cancelReason: z.string().nullable(),
  kind: z.enum(['group', 'private']),
  title: z.string(),
  level: z.string().nullable(),
  club: z.object({
    name: z.string(),
    address: z.string(),
    city: z.string(),
    photo: z.string(),
    color: z.string(),
  }),
  clubId: uuid,
  teacher: z.string(),
  teacherId: uuid,
})

export const teacherClass = classCard.extend({
  students: z.array(
    z.object({
      id: uuid,
      name: z.string(),
      phone: z.string(),
      attendance: attendanceStatus,
      guest: z.boolean(),
    }),
  ),
})

export const studentClass = classCard.extend({
  mine: z.array(z.object({ studentId: uuid, name: z.string(), attendance: attendanceStatus })),
  classmates: z.array(z.string()).describe('Solo los nombres de pila de los compañeros.'),
})

export const payment = z.object({
  id: uuid,
  accountId: uuid,
  month,
  amountCents: cents,
  currency: z.literal('EUR'),
  method: paymentMethod,
  paidOn: isoDate,
  voided: z.boolean(),
  voidReason: z.string().nullable(),
  reversesId: uuid.nullable().describe('En una anulación, el pago al que anula.'),
  createdBy: z.string().nullable(),
})

export const pageOf = <T extends z.ZodType>(item: T) =>
  z.object({
    data: z.array(item),
    meta: z.object({ limit: z.number().int(), count: z.number().int(), nextCursor: z.string().nullable() }),
  })
