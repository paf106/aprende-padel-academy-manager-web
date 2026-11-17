import { preflight } from '@/lib/api/cors'
import { handlerFor } from '@/lib/api/v1'

export const GET = handlerFor('listAccounts')
export const OPTIONS = preflight
