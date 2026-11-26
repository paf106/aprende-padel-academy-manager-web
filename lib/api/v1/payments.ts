import { z } from 'zod'
import { defineRoute, created, ok } from '@/lib/api/define'
import { paginate, pageQuery } from '@/lib/api/pagination'
import { ApiProblem, fromAction, problems } from '@/lib/api/problem'
import {
  assertMonthInRange,
  cents,
  isoDate,
  month,
  pageOf,
  payment,
  paymentMethod,
  uuid,
} from '@/lib/api/v1/schemas'
import { registerPayment, reversePayment } from '@/lib/services/actions'
import { requirePayments, toPayment, visibleAccounts } from '@/lib/api/v1/payments-shared'

export const listPayments = defineRoute({
  method: 'GET',
  path: '/payments',
  operationId: 'listPayments',
  summary: 'Pagos de un mes o de un rango de meses',
  description:
    'El libro de pagos del mes, con las anulaciones como entradas aparte que apuntan al pago (`reversesId`). Alumnos: los de su cuenta. Profesores: los de las cuentas de sus alumnos. Administradores: todos.',
  tags: ['Pagos'],
  roles: ['admin', 'teacher', 'student'],
  query: pageQuery.extend({
    month: month.optional().describe('Por defecto, el mes actual.'),
    from: month.optional().describe('Primer mes de un rango (con `to`); sustituye a `month`.'),
    to: month.optional().describe('Último mes del rango.'),
    accountId: uuid.optional(),
  }),
  response: { status: 200, schema: pageOf(payment), description: 'Una página de pagos.' },
  handler: async ({ ctx, query }) => {
    await requirePayments(ctx)
    const forMonth = query.month ?? ctx.today.slice(0, 7)
    const [first, last] =
      query.from || query.to
        ? [query.from ?? query.to ?? forMonth, query.to ?? query.from ?? forMonth]
        : [forMonth, forMonth]
    if (last < first) throw new ApiProblem(422, 'invalid_range', '`to` no puede ser anterior a `from`.')
    assertMonthInRange(first, ctx.today)
    const data = await ctx.data()
    const visible = visibleAccounts(ctx, data, last)
    const items = data.payments
      .filter(
        (p) =>
          p.month >= first &&
          p.month <= last &&
          visible(p.accountId) &&
          (!query.accountId || p.accountId === query.accountId),
      )
      .map((p) => toPayment(data, p))
      .sort((a, b) => `${b.paidOn}#${b.id}`.localeCompare(`${a.paidOn}#${a.id}`))
    return ok(paginate(items, query, (p) => `${p.paidOn}#${p.id}`, 'desc'))
  },
})

export const getPayment = defineRoute({
  method: 'GET',
  path: '/payments/{id}',
  operationId: 'getPayment',
  summary: 'Un pago',
  tags: ['Pagos'],
  roles: ['admin', 'teacher', 'student'],
  params: z.object({ id: uuid }),
  etag: true,
  response: { status: 200, schema: payment, description: 'El pago.' },
  handler: async ({ ctx, params }) => {
    await requirePayments(ctx)
    const data = await ctx.data()
    const record = data.payments.find((p) => p.id === params.id)
    if (!record || !visibleAccounts(ctx, data, record.month)(record.accountId)) {
      throw problems.notFound('No encontramos el pago.', 'payment_not_found')
    }
    return ok(toPayment(data, record))
  },
})

export const createPayment = defineRoute({
  method: 'POST',
  path: '/payments',
  operationId: 'createPayment',
  summary: 'Registra un pago',
  description:
    'Cuenta directamente. Los profesores solo pueden cobrar a cuentas de alumnos de sus clases; los pagos no se editan ni se borran, solo un administrador puede anularlos. **Requiere** la cabecera `Idempotency-Key`: si se reintenta con la misma clave se devuelve el primer resultado y no se crea otro pago.',
  tags: ['Pagos'],
  roles: ['admin', 'teacher'],
  idempotent: true,
  body: z.object({
    accountId: uuid,
    month,
    amountCents: cents.min(1).max(1_000_000),
    method: paymentMethod,
    paidOn: isoDate.describe('Fecha del cobro; no puede ser futura.'),
  }),
  response: { status: 201, schema: payment, description: 'El pago creado. `Location` apunta a él.' },
  handler: async ({ ctx, body }) => {
    await requirePayments(ctx)
    const principal = ctx.principal
    if (principal.role === 'student') throw problems.forbidden()
    assertMonthInRange(body.month, ctx.today)
    const before = await ctx.data()
    const result = registerPayment(before, principal, body, ctx.today, true)
    if (!result.ok) throw fromAction(result)
    await ctx.save(before, result.data)
    const known = new Set(before.payments.map((p) => p.id))
    const added = result.data.payments.find((p) => !known.has(p.id))
    if (!added) throw problems.internal()
    const body201 = { ...toPayment(result.data, added), createdBy: principal.email || null }
    return created(body201, `/api/v1/payments/${added.id}`)
  },
})

export const createReversal = defineRoute({
  method: 'POST',
  path: '/payments/{id}/reversal',
  operationId: 'reversePayment',
  summary: 'Anula un pago',
  description:
    'Solo administradores. Crea una entrada que apunta al pago; el original se conserva en el historial y deja de contar.',
  tags: ['Pagos'],
  roles: ['admin'],
  params: z.object({ id: uuid }),
  body: z.object({ reason: z.string().trim().min(1).max(200).describe('Motivo de la anulación.') }),
  response: { status: 201, schema: payment, description: 'La entrada de anulación.' },
  handler: async ({ ctx, params, body }) => {
    await requirePayments(ctx)
    const before = await ctx.data()
    const result = reversePayment(before, params.id, body.reason)
    if (!result.ok) throw fromAction(result)
    await ctx.save(before, result.data)
    const entry = result.data.payments.find((p) => p.reversesId === params.id)
    if (!entry) throw problems.internal()
    return created(
      toPayment(result.data, { ...entry, createdByEmail: ctx.principal.email }),
      `/api/v1/payments/${entry.id}`,
    )
  },
})

export const listPaymentMethods = defineRoute({
  method: 'GET',
  path: '/payment-methods',
  operationId: 'listPaymentMethods',
  summary: 'Métodos de pago admitidos',
  description: 'Los que la academia acepta al registrar un pago.',
  tags: ['Pagos'],
  roles: ['admin', 'teacher'],
  response: {
    status: 200,
    schema: z.object({ data: z.array(paymentMethod) }),
    description: 'Los métodos admitidos.',
  },
  handler: async ({ ctx }) => {
    await requirePayments(ctx)
    return ok({ data: (await ctx.data()).billing.allowedPaymentMethods })
  },
})
