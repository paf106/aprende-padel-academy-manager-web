import { z } from 'zod'

/** The rule of the project (the same as supabase/config.toml): Supabase refuses anything weaker. */
export const PASSWORD_HINT = 'Mínimo 10 caracteres, con mayúsculas, minúsculas y números.'

export const passwordSchema = z
  .string()
  .min(10, PASSWORD_HINT)
  .max(72, 'Máximo 72 caracteres.')
  .refine((value) => /[a-z]/.test(value) && /[A-Z]/.test(value) && /\d/.test(value), PASSWORD_HINT)
