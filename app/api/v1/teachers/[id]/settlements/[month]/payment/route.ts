import { preflight } from '@/lib/api/cors'
import { handlerFor } from '@/lib/api/v1'

export const PUT = handlerFor('paySettlement')
export const DELETE = handlerFor('undoSettlementPayment')
export const OPTIONS = preflight
