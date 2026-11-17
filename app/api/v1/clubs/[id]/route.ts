import { preflight } from '@/lib/api/cors'
import { handlerFor } from '@/lib/api/v1'

export const GET = handlerFor('getSedes')
export const PATCH = handlerFor('updateSedes')
export const DELETE = handlerFor('deleteSedes')
export const OPTIONS = preflight
