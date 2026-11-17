import { preflight } from '@/lib/api/cors'
import { handlerFor } from '@/lib/api/v1'

export const GET = handlerFor('getGrupos')
export const PATCH = handlerFor('updateGrupos')
export const DELETE = handlerFor('deleteGrupos')
export const OPTIONS = preflight
