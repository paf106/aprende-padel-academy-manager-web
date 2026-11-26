import { z, type ZodType } from 'zod'
import { isIsoDate, isMonth, isTime } from '@/lib/core/dates'

export type ValidationResult<T> = { ok: true; data: T } | { ok: false; errors: Record<string, string> }

export function validate<T>(schema: ZodType<T>, input: unknown): ValidationResult<T> {
  const result = schema.safeParse(input)
  if (result.success) return { ok: true, data: result.data }
  const errors: Record<string, string> = {}
  for (const issue of result.error.issues) {
    const key = String(issue.path[0] ?? '_')
    errors[key] ??= issue.message
  }
  return { ok: false, errors }
}

/** A real calendar date (YYYY-MM-DD): 2026-02-31 is refused. The message is what the form shows. */
export const dateField = (message = 'Fecha no válida') => z.string().refine(isIsoDate, message)
/** A month (YYYY-MM, 01 to 12). */
export const monthField = (message = 'Mes no válido') => z.string().refine(isMonth, message)
/** A time of day (HH:MM, 00:00 to 23:59). */
export const timeField = (message = 'Hora no válida') => z.string().refine(isTime, message)
