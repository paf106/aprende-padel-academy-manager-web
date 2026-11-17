import { preflight } from '@/lib/api/cors'
import { handlerFor } from '@/lib/api/v1'

export const GET = handlerFor('searchStudents')
export const OPTIONS = preflight
