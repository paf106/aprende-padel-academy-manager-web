import { preflight } from '@/lib/api/cors'
import { handlerFor } from '@/lib/api/v1'

export const GET = handlerFor('listTournamentEntries')
export const POST = handlerFor('enrollInTournament')
export const OPTIONS = preflight
