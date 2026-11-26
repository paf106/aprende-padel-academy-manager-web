import { z } from 'zod'
import { defineRoute, ok } from '@/lib/api/define'
import { paginate, pageQuery } from '@/lib/api/pagination'
import { problems } from '@/lib/api/problem'
import { assertMonthInRange, cents, month, pageOf, uuid } from '@/lib/api/v1/schemas'
import { buildCharges } from '@/lib/data/billing'
import { studentPayments } from '@/lib/services/views'
import { requirePayments, visibleAccounts } from '@/lib/api/v1/payments-shared'

const chargeStatus = z.enum(['paid', 'partial', 'pending', 'none'])

const chargeRow = z.object({
  accountId: uuid,
  name: z.string(),
  status: chargeStatus,
  dueCents: cents,
  paidCents: cents,
  balanceCents: cents,
  debtCents: cents.describe('Lo que se debe de meses anteriores.'),
})

export const listCharges = defineRoute({
  method: 'GET',
  path: '/charges',
  operationId: 'listCharges',
  summary: 'Cuotas de un mes',
  description:
    'Lo que debe cada cuenta en el mes. Alumnos: solo la suya. Profesores: las cuentas de sus alumnos. Administradores: todas.',
  tags: ['Pagos'],
  roles: ['admin', 'teacher', 'student'],
  query: pageQuery.extend({
    month: month.optional().describe('Por defecto, el mes actual.'),
    status: chargeStatus.optional(),
  }),
  response: { status: 200, schema: pageOf(chargeRow), description: 'Una página de cuotas.' },
  handler: async ({ ctx, query }) => {
    await requirePayments(ctx)
    const forMonth = query.month ?? ctx.today.slice(0, 7)
    assertMonthInRange(forMonth, ctx.today)
    const data = await ctx.data()
    const visible = visibleAccounts(ctx, data, forMonth)
    const items = buildCharges(data, `${forMonth}-01`)
      .filter((c) => visible(c.account.id) && (!query.status || c.status === query.status))
      .map((c) => ({
        accountId: c.account.id,
        name: c.account.name,
        status: c.status,
        dueCents: c.dueCents,
        paidCents: c.paidCents,
        balanceCents: c.balanceCents,
        debtCents: c.debtCents,
      }))
      .sort((a, b) =>
        `${a.name.toLowerCase()}#${a.accountId}`.localeCompare(`${b.name.toLowerCase()}#${b.accountId}`),
      )
    return ok(paginate(items, query, (c) => `${c.name.toLowerCase()}#${c.accountId}`))
  },
})

export const getAccountCharge = defineRoute({
  method: 'GET',
  path: '/accounts/{accountId}/charges/{month}',
  operationId: 'getAccountCharge',
  summary: 'Cuota de una cuenta con su desglose',
  description:
    'Por cada miembro, las clases cobradas (con sus fechas), descuentos y extras, más los pagos del mes.',
  tags: ['Pagos'],
  roles: ['admin', 'teacher', 'student'],
  params: z.object({ accountId: uuid, month }),
  etag: true,
  response: { status: 200, schema: z.object({}).loose(), description: 'El desglose del mes.' },
  handler: async ({ ctx, params }) => {
    await requirePayments(ctx)
    assertMonthInRange(params.month, ctx.today)
    const data = await ctx.data()
    if (
      !visibleAccounts(ctx, data, params.month)(params.accountId) ||
      !data.accounts.some((a) => a.id === params.accountId)
    ) {
      throw problems.notFound('No encontramos la cuenta.', 'account_not_found')
    }
    const asStudent = {
      role: 'student' as const,
      userId: '',
      email: '',
      organizationId: '',
      accountId: params.accountId,
      studentId: '',
    }
    return ok(studentPayments(data, asStudent, params.month))
  },
})
