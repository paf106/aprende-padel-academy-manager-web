import { preflight } from '@/lib/api/cors'
import { handlerFor } from '@/lib/api/v1'

export const GET = handlerFor('getProfesores')
export const PATCH = handlerFor('updateProfesores')
export const DELETE = handlerFor('deleteProfesores')
export const OPTIONS = preflight
