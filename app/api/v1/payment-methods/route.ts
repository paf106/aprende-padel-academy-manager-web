import { preflight } from '@/lib/api/cors'
import { handlerFor } from '@/lib/api/v1'

export const GET = handlerFor('listPaymentMethods')
export const OPTIONS = preflight
