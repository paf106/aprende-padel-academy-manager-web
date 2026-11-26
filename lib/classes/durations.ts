import { z } from 'zod'
import { classDurations } from '@/lib/core/types'

export const durationSchema = z.union([z.literal(60), z.literal(90)])

/** The lengths of a class as dropdown options (the value is a string, as dropdowns hold text). */
export const DURATION_OPTIONS = classDurations.map((minutes) => ({
  value: String(minutes),
  label: `${minutes} min`,
}))
