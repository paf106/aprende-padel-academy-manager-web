import { preflight } from '@/lib/api/cors'
import { handlerFor } from '@/lib/api/v1'

export const GET = handlerFor('listAlumnos')
export const POST = handlerFor('createAlumnos')
export const OPTIONS = preflight
