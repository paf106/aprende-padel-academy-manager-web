import { preflight } from '@/lib/api/cors'
import { handlerFor } from '@/lib/api/v1'

export const POST = handlerFor('reversePayment')
export const OPTIONS = preflight
