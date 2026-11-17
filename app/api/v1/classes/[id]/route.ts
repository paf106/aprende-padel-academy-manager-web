import { preflight } from '@/lib/api/cors'
import { handlerFor } from '@/lib/api/v1'

export const GET = handlerFor('getClass')
export const PATCH = handlerFor('updateClass')
export const OPTIONS = preflight
