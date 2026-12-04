import { isIsoDate, isMonth } from '@/lib/core/dates'
import type { AppData } from '@/lib/data/types'

/** Why an action on the ledger is refused: the message the user sees, and the status and code the API answers with. */
export type RuleProblem = { status: number; message: string; code?: string }

const problem = (status: number, message: string, code?: string): RuleProblem => ({ status, message, code })

/**
 * What makes marking a teacher's month as paid invalid, or null. The panel and the API apply the same rules, so the
 * answer is the same whichever way the settlement is paid.
 */
export function settlementError(
  state: Pick<AppData, 'teachers' | 'teacherSettlements'>,
  input: { teacherId: string; month: string; paidOn: string; amountCents: number },
  today: string,
): RuleProblem | null {
  if (!state.teachers.some((t) => t.id === input.teacherId))
    return problem(404, 'No encontramos al profesor.', 'teacher_not_found')
  if (!isMonth(input.month)) return problem(400, 'El mes no es válido.')
  if (!isIsoDate(input.paidOn) || input.paidOn > today) return problem(400, 'La fecha del pago no es válida.')
  if (input.amountCents <= 0) return problem(409, 'No hay nada que liquidar este mes.', 'nothing_to_settle')
  if (state.teacherSettlements.some((s) => s.teacherId === input.teacherId && s.month === input.month))
    return problem(409, 'Este mes ya está liquidado.', 'settlement_already_paid')
  return null
}

/** What makes voiding a payment invalid, or null: it must exist, be a payment (not a void), be active, and have a reason. */
export function voidError(
  state: Pick<AppData, 'payments'>,
  paymentId: string,
  reason: string,
): RuleProblem | null {
  const payment = state.payments.find((p) => p.id === paymentId)
  if (!payment || payment.reversesId) return problem(404, 'No encontramos el pago.', 'payment_not_found')
  if (state.payments.some((p) => p.reversesId === paymentId))
    return problem(409, 'El pago ya está anulado.', 'payment_already_voided')
  if (!reason.trim()) return problem(400, 'Indica el motivo de la anulación.')
  return null
}

/** The payment of the same account, month, date and amount that is already in the ledger and has not been voided, if any. */
export function samePayment(
  payments: AppData['payments'],
  input: { accountId: string; month: string; paidOn: string; amountCents: number | null },
) {
  if (input.amountCents === null) return undefined
  return payments.find(
    (p) =>
      p.accountId === input.accountId &&
      p.month === input.month &&
      p.paidOn === input.paidOn &&
      !p.reversesId &&
      p.amountCents === input.amountCents,
  )
}

/** How much of a payment goes beyond what the account owes that month: it stays as credit for the next month. */
export const paymentSurplusCents = (charge: { paidCents: number; dueCents: number }, amountCents: number) =>
  Math.max(0, charge.paidCents + amountCents - charge.dueCents)
