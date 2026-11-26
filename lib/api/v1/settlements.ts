import { z } from 'zod'
import { defineRoute, noContent, ok } from '@/lib/api/define'
import { paginate, pageQuery } from '@/lib/api/pagination'
import { fromAction, problems } from '@/lib/api/problem'
import { assertMonthInRange, cents, isoDate, month, pageOf, uuid } from '@/lib/api/v1/schemas'
import { buildSettlements } from '@/lib/data/billing'
import type { AppData } from '@/lib/data/types'
import { payTeacherSettlement, undoTeacherSettlement } from '@/lib/services/actions'
import { requirePayments } from '@/lib/api/v1/payments-shared'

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
    await requirePayments(ctx)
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
    await requirePayments(ctx)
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
    await requirePayments(ctx)
    const before = await ctx.data()
    const result = undoTeacherSettlement(before, params.id, params.month)
    if (!result.ok) throw fromAction(result)
    await ctx.save(before, result.data)
    return noContent()
  },
})
