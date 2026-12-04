import { isIsoDate, isMonth } from '@/lib/core/dates'
import type { PaymentMethod } from '@/lib/core/types'

const MAX_PAYMENT_CENTS = 1_000_000

export type PaymentInput = {
  accountId: string
  month: string
  amountCents: number
  method: PaymentMethod
  paidOn: string
}

/**
 * What makes a payment invalid, as a message for the user, or null. The panel and the API apply the same rules: the
 * ledger cannot be edited afterwards, so a payment with a future date or a method the academy does not accept must
 * never get in.
 */
export function paymentInputError(
  input: Pick<PaymentInput, 'month' | 'amountCents' | 'method' | 'paidOn'>,
  allowedMethods: readonly PaymentMethod[],
  today: string,
): { status: number; message: string; field: 'month' | 'amount' | 'method' | 'date' } | null {
  if (!isMonth(input.month)) return { status: 400, message: 'El mes no es válido.', field: 'month' }
  if (
    !Number.isSafeInteger(input.amountCents) ||
    input.amountCents <= 0 ||
    input.amountCents > MAX_PAYMENT_CENTS
  ) {
    return { status: 400, message: 'El importe no es válido.', field: 'amount' }
  }
  if (!allowedMethods.includes(input.method))
    return { status: 400, message: 'Método de pago no permitido.', field: 'method' }
  if (!isIsoDate(input.paidOn) || input.paidOn > today)
    return { status: 400, message: 'La fecha del pago no es válida.', field: 'date' }
  return null
}
