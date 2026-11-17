import { preflight } from '@/lib/api/cors'
import { handlerFor } from '@/lib/api/v1'

export const PATCH = handlerFor('setAttendanceBulk')
export const OPTIONS = preflight
