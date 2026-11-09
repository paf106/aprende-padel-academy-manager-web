import { registerPayment } from '@/lib/mobile/actions'
import { errorResponse, handle, json, paymentsEnabled, respondWith, today } from '@/lib/mobile/http'
import { month as monthSchema, paymentBody } from '@/lib/mobile/schemas'
import { studentPayments, teacherPayments } from '@/lib/mobile/views'

/** Students get the charge and payments of the month; teachers their settlement and the accounts they can collect. */
export const GET = (request: Request) =>
  handle(request, async ({ principal, data }) => {
    const requested = new URL(request.url).searchParams.get('month') ?? today().slice(0, 7)
    const month = monthSchema.safeParse(requested)
    if (!month.success) return errorResponse(400, 'El mes no es válido.')
    if (principal.role === 'student') {
      return (await paymentsEnabled(principal))
        ? json(studentPayments(data, principal, month.data))
        : errorResponse(403, 'El módulo de pagos no está activado.')
    }
    return json(teacherPayments(data, principal, month.data, await paymentsEnabled(principal)))
  })

/** A teacher registers the payment of a student of theirs. It counts directly. */
export const POST = (request: Request) =>
  handle(request, async ({ principal, data }) => {
    if (principal.role !== 'teacher')
      return errorResponse(403, 'Solo los profesores pueden registrar cobros.')
    const body = paymentBody.safeParse(await request.json().catch(() => null))
    if (!body.success) return errorResponse(400, 'Los datos del pago no son válidos.')
    const enabled = await paymentsEnabled(principal)
    return respondWith(
      principal,
      data,
      registerPayment(data, principal, body.data, today(), enabled),
      (after) => teacherPayments(after, principal, body.data.month, enabled),
    )
  })
