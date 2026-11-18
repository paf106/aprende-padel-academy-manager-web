import { z } from 'zod'
import { defineRoute, created, noContent, ok } from '@/lib/api/define'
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
import { activePayments, buildCharges, buildSettlements } from '@/lib/data/billing'
import type { AppData, PaymentRecord } from '@/lib/data/types'
import {
  payTeacherSettlement,
  registerPayment,
  reversePayment,
  undoTeacherSettlement,
} from '@/lib/services/actions'
import { studentPayments, teacherAccountIds, teacherGroups } from '@/lib/services/views'
import type { ApiContext } from '@/lib/api/context'

const chargeStatus = z.enum(['paid', 'partial', 'pending', 'none'])

export function toPayment(data: AppData, record: PaymentRecord) {
  const active = new Set(activePayments(data.payments).map((p) => p.id))
  const reversal = data.payments.find((p) => p.reversesId === record.id)
  return {
    id: record.id,
    accountId: record.accountId,
    month: record.month,
    amountCents: record.amountCents,
    currency: 'EUR' as const,
    method: record.method,
    paidOn: record.paidOn,
    voided: !record.reversesId && !active.has(record.id),
    voidReason: record.reversesId ? (record.voidReason ?? null) : (reversal?.voidReason ?? null),
    reversesId: record.reversesId ?? null,
    createdBy: record.createdByEmail ?? null,
  }
}

/** The module can be switched off per academy; nobody reads or writes payments then. */
async function requirePayments(ctx: ApiContext) {
  if (!(await ctx.paymentsEnabled())) {
    throw new ApiProblem(403, 'module_disabled', 'El módulo de pagos no está activado.')
  }
}

/** Accounts the caller can see payments of: a student their own, a teacher those of their students, an admin all. */
function visibleAccounts(ctx: ApiContext, data: AppData, forMonth: string): (accountId: string) => boolean {
  const principal = ctx.principal
  if (principal.role === 'student') return (id) => id === principal.accountId
  if (principal.role === 'teacher') {
    const ids = teacherAccountIds(data, principal.teacherId, forMonth)
    return (id) => ids.has(id)
  }
  return () => true
}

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
      query.from || query.to ? [query.from ?? query.to!, query.to ?? query.from!] : [forMonth, forMonth]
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

const settlementRow = z.object({
  teacherId: uuid,
  name: z.string(),
  sessions: z.number().int(),
  hours: z.number(),
  amountCents: cents,
  currency: z.literal('EUR'),
  paid: z.object({ paidOn: isoDate, amountCents: cents }).nullable(),
})

function settlementsOf(data: AppData, forMonth: string) {
  const records = new Map(
    data.teacherSettlements.filter((s) => s.month === forMonth).map((s) => [s.teacherId, s]),
  )
  return buildSettlements(data, `${forMonth}-01`).map((row) => {
    const record = records.get(row.teacherId)
    return {
      teacherId: row.teacherId,
      name: row.name,
      sessions: row.sessions,
      hours: row.hours,
      amountCents: row.totalCents,
      currency: 'EUR' as const,
      paid: record ? { paidOn: record.paidOn, amountCents: record.amountCents } : null,
    }
  })
}

export const listSettlements = defineRoute({
  method: 'GET',
  path: '/settlements',
  operationId: 'listSettlements',
  summary: 'Liquidaciones a profesores de un mes',
  description: 'Lo que se paga a cada profesor por las clases terminadas. Los profesores solo ven la suya.',
  tags: ['Liquidaciones'],
  roles: ['admin', 'teacher'],
  query: pageQuery.extend({ month: month.optional().describe('Por defecto, el mes actual.') }),
  response: { status: 200, schema: pageOf(settlementRow), description: 'Una página de liquidaciones.' },
  handler: async ({ ctx, query }) => {
    const forMonth = query.month ?? ctx.today.slice(0, 7)
    assertMonthInRange(forMonth, ctx.today)
    const principal = ctx.principal
    const items = settlementsOf(await ctx.data(), forMonth)
      .filter(
        (s) =>
          principal.role === 'admin' || (principal.role === 'teacher' && s.teacherId === principal.teacherId),
      )
      .sort((a, b) =>
        `${a.name.toLowerCase()}#${a.teacherId}`.localeCompare(`${b.name.toLowerCase()}#${b.teacherId}`),
      )
    return ok(paginate(items, query, (s) => `${s.name.toLowerCase()}#${s.teacherId}`))
  },
})

const settlementParams = z.object({ id: uuid, month })

export const putSettlementPayment = defineRoute({
  method: 'PUT',
  path: '/teachers/{id}/settlements/{month}/payment',
  operationId: 'paySettlement',
  summary: 'Marca la liquidación de un profesor como pagada',
  description:
    'Solo administradores. Guarda lo que se pagó tal y como estaba (importe, clases y horas). Repetir la petición devuelve la liquidación ya pagada sin cambiarla.',
  tags: ['Liquidaciones'],
  roles: ['admin'],
  params: settlementParams,
  body: z.object({ paidOn: isoDate.optional().describe('Por defecto, hoy.') }).default({}),
  response: { status: 200, schema: settlementRow, description: 'La liquidación pagada.' },
  handler: async ({ ctx, params, body }) => {
    assertMonthInRange(params.month, ctx.today)
    const before = await ctx.data()
    const row = settlementsOf(before, params.month).find((s) => s.teacherId === params.id)
    if (!row) throw problems.notFound('No encontramos al profesor.', 'teacher_not_found')
    if (row.paid) return ok(row)
    const result = payTeacherSettlement(
      before,
      {
        teacherId: params.id,
        month: params.month,
        paidOn: body.paidOn ?? ctx.today,
        amountCents: row.amountCents,
        sessions: row.sessions,
        hours: row.hours,
      },
      ctx.today,
    )
    if (!result.ok) throw fromAction(result)
    await ctx.save(before, result.data)
    return ok(settlementsOf(result.data, params.month).find((s) => s.teacherId === params.id))
  },
})

export const deleteSettlementPayment = defineRoute({
  method: 'DELETE',
  path: '/teachers/{id}/settlements/{month}/payment',
  operationId: 'undoSettlementPayment',
  summary: 'Deshace una liquidación marcada como pagada por error',
  tags: ['Liquidaciones'],
  roles: ['admin'],
  params: settlementParams,
  response: { status: 204, description: 'Hecho.' },
  handler: async ({ ctx, params }) => {
    const before = await ctx.data()
    const result = undoTeacherSettlement(before, params.id, params.month)
    if (!result.ok) throw fromAction(result)
    await ctx.save(before, result.data)
    return noContent()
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
