import { preflight } from '@/lib/api/cors'
import { handlerFor } from '@/lib/api/v1'

export const PATCH = handlerFor('updateTournamentEntry')
export const DELETE = handlerFor('removeTournamentEntry')
export const OPTIONS = preflight
