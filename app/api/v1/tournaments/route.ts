import { preflight } from '@/lib/api/cors'
import { handlerFor } from '@/lib/api/v1'

export const GET = handlerFor('listTournaments')
export const POST = handlerFor('createTournament')
export const OPTIONS = preflight
