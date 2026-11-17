import { preflight } from '@/lib/api/cors'
import { handlerFor } from '@/lib/api/v1'

export const GET = handlerFor('getCursos')
export const PATCH = handlerFor('updateCursos')
export const DELETE = handlerFor('deleteCursos')
export const OPTIONS = preflight
