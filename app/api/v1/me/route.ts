import { preflight } from '@/lib/api/cors'
import { handlerFor } from '@/lib/api/v1'

export const GET = handlerFor('getMe')
export const PATCH = handlerFor('updateMe')
export const OPTIONS = preflight
