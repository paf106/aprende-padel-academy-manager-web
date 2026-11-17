import { preflight } from '@/lib/api/cors'
import { handlerFor } from '@/lib/api/v1'

export const GET = handlerFor('listSedes')
export const POST = handlerFor('createSedes')
export const OPTIONS = preflight
