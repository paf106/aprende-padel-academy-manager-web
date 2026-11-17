import { preflight } from '@/lib/api/cors'
import { handlerFor } from '@/lib/api/v1'

export const GET = handlerFor('listProfesores')
export const POST = handlerFor('createProfesores')
export const OPTIONS = preflight
