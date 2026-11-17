import { preflight } from '@/lib/api/cors'
import { handlerFor } from '@/lib/api/v1'

export const GET = handlerFor('getClassNote')
export const PUT = handlerFor('saveClassNote')
export const DELETE = handlerFor('deleteClassNote')
export const OPTIONS = preflight
