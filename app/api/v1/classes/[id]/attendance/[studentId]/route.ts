import { preflight } from '@/lib/api/cors'
import { handlerFor } from '@/lib/api/v1'

export const PUT = handlerFor('setAttendance')
export const OPTIONS = preflight
