import { z } from 'zod'
import { addDays } from '@/lib/core/calendar-nav'
import { isIsoDate, isMonth } from '@/lib/core/dates'

export const isoDate = z.string().refine(isIsoDate, 'Fecha no válida')
export const month = z.string().refine(isMonth, 'Mes no válido')

export const attendanceBody = z.object({
  studentId: z.uuid().optional(),
  attendance: z.enum(['unmarked', 'present', 'absent']),
})

export const statusBody = z.discriminatedUnion('status', [
  z.object({ status: z.literal('completed') }),
  z.object({ status: z.literal('pending') }),
  z.object({
    status: z.literal('cancelled'),
    reason: z.string().min(1).max(40),
    creditedStudentIds: z.array(z.uuid()).max(10).optional(),
  }),
])

export const paymentBody = z.object({
  accountId: z.uuid(),
  month,
  amountCents: z.number().int().positive().max(1_000_000),
  method: z.enum(['cash', 'transfer', 'bizum']),
  paidOn: isoDate,
})

export const phoneBody = z.object({ phone: z.string().min(6).max(24) })

const MAX_RANGE_DAYS = 400

/** The date range of a list request, with sensible defaults (a month back, two months ahead) and a hard limit. */
export function rangeFrom(params: URLSearchParams, today: string) {
  const from = params.get('from') ?? addDays(today, -30)
  const to = params.get('to') ?? addDays(today, 60)
  if (!isIsoDate(from) || !isIsoDate(to) || to < from || addDays(from, MAX_RANGE_DAYS) < to) return null
  return { from, to }
}
