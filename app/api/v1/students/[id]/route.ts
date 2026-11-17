import { preflight } from '@/lib/api/cors'
import { handlerFor } from '@/lib/api/v1'

export const GET = handlerFor('getAlumnos')
export const PATCH = handlerFor('updateAlumnos')
export const DELETE = handlerFor('deleteAlumnos')
export const OPTIONS = preflight
