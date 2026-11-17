import { preflight } from '@/lib/api/cors'
import { handlerFor } from '@/lib/api/v1'

export const DELETE = handlerFor('removeTournamentPlayer')
export const OPTIONS = preflight
