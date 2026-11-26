import { z } from 'zod'
import { defineRoute, ok } from '@/lib/api/define'
import { assertMonthInRange, month, uuid } from '@/lib/api/v1/schemas'
import { teacherAccountIds, teacherGroups } from '@/lib/services/views'
import { requirePayments } from '@/lib/api/v1/payments-shared'

const groupPerson = z.object({ studentId: uuid, name: z.string(), accountId: uuid, accountName: z.string() })

export const listPaymentGroups = defineRoute({
  method: 'GET',
  path: '/payment-groups',
  operationId: 'listPaymentGroups',
  summary: 'Alumnos del profesor por grupo, para revisar los cobros',
  description:
    'Solo profesores. Sus grupos activos (por día y hora) con sus alumnos, y en `others` los alumnos que solo tuvieron otras clases ese mes. Los pagos son por cuenta: una cuenta aparece en cada grupo donde esté uno de sus alumnos; su estado está en `/charges`.',
  tags: ['Pagos'],
  roles: ['teacher'],
  query: z.object({ month: month.optional().describe('Por defecto, el mes actual.') }),
  response: {
    status: 200,
    schema: z.object({
      groups: z.array(
        z.object({
          id: uuid,
          name: z.string(),
          clubName: z.string(),
          weekday: z.number().int().describe('1 = lunes ... 7 = domingo.'),
          start: z.string(),
          students: z.array(groupPerson),
        }),
      ),
      others: z.array(groupPerson),
    }),
    description: 'Los grupos del profesor con sus alumnos.',
  },
  handler: async ({ ctx, query }) => {
    await requirePayments(ctx)
    const forMonth = query.month ?? ctx.today.slice(0, 7)
    assertMonthInRange(forMonth, ctx.today)
    const data = await ctx.data()
    const principal = ctx.principal
    if (principal.role !== 'teacher') return ok({ groups: [], others: [] })
    return ok(
      teacherGroups(
        data,
        principal.teacherId,
        forMonth,
        teacherAccountIds(data, principal.teacherId, forMonth),
      ),
    )
  },
})
