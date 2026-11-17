import { preflight } from '@/lib/api/cors'
import { handlerFor } from '@/lib/api/v1'

export const GET = handlerFor('getAccount')
export const PATCH = handlerFor('renameAccount')
export const OPTIONS = preflight
