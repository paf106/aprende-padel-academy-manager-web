import { preflight } from '@/lib/api/cors'
import { handlerFor } from '@/lib/api/v1'

export const GET = handlerFor('listGrupos')
export const POST = handlerFor('createGrupos')
export const OPTIONS = preflight
