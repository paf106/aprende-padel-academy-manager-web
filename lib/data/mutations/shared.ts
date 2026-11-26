import { todayInOrg } from '@/lib/core/dates'

export const today = () => todayInOrg()
export const newId = () => crypto.randomUUID()
