import { preflight } from '@/lib/api/cors'
import { handlerFor } from '@/lib/api/v1'

export const GET = handlerFor('listPayments')
export const POST = handlerFor('createPayment')
export const OPTIONS = preflight
