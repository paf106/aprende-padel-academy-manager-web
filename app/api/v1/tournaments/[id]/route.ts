import { preflight } from '@/lib/api/cors'
import { handlerFor } from '@/lib/api/v1'

export const GET = handlerFor('getTournament')
export const PATCH = handlerFor('updateTournament')
export const DELETE = handlerFor('deleteTournament')
export const OPTIONS = preflight
