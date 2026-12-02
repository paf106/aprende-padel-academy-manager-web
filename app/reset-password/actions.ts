'use server'

import { requireEnv } from '@/lib/core/env'
import { passwordSchema } from '@/lib/core/password'
import { z } from 'zod'

export type ResetState = { error?: string; done?: boolean } | null

const schema = z.object({
  token: z.string().min(20).max(4000),
  password: passwordSchema,
})

/**
 * Sets the new password with the one-time token of the email link. It talks to Supabase with that token alone, so no
 * session is left in this browser: the person goes back to the login (or to the app) with the new password.
 */
export async function resetPassword(_: ResetState, formData: FormData): Promise<ResetState> {
  const parsed = schema.safeParse({ token: formData.get('token'), password: formData.get('password') })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Datos no válidos.' }
  if (formData.get('confirm') !== parsed.data.password) return { error: 'Las contraseñas no coinciden.' }
  const response = await fetch(`${requireEnv('NEXT_PUBLIC_SUPABASE_URL')}/auth/v1/user`, {
    method: 'PUT',
    headers: {
      apikey: requireEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'),
      Authorization: `Bearer ${parsed.data.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ password: parsed.data.password }),
    cache: 'no-store',
  })
  if (response.ok) {
    // The recovery session served its purpose: the person signs in again with the new password.
    await fetch(`${requireEnv('NEXT_PUBLIC_SUPABASE_URL')}/auth/v1/logout?scope=global`, {
      method: 'POST',
      headers: {
        apikey: requireEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'),
        Authorization: `Bearer ${parsed.data.token}`,
      },
      cache: 'no-store',
    }).catch(() => undefined)
    return { done: true }
  }
  const body = (await response.json().catch(() => ({}))) as { error_code?: string; msg?: string }
  if (body.error_code === 'same_password')
    return { error: 'La contraseña nueva debe ser distinta de la anterior.' }
  if (body.error_code === 'weak_password')
    return { error: 'La contraseña es demasiado débil. Prueba con otra.' }
  if (response.status === 401 || response.status === 403) {
    return { error: 'El enlace ha caducado o ya se usó. Pide uno nuevo.' }
  }
  return { error: 'No se ha podido cambiar la contraseña. Inténtalo de nuevo.' }
}
