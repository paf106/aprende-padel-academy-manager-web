import { preflight } from '@/lib/api/cors'
import { handlerFor } from '@/lib/api/v1'

export const GET = handlerFor('listCursos')
export const POST = handlerFor('createCursos')
export const OPTIONS = preflight
