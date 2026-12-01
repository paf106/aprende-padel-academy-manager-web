'use server'

import { requireEnv } from '@/lib/core/env'
import { createClient } from '@supabase/supabase-js'
import { headers } from 'next/headers'
import { z } from 'zod'
import { clientAddress, sharedRateLimit } from '@/lib/security/shared-rate-limit'

const WINDOW_SECONDS = 15 * 60
const emailSchema = z.email()

export type ForgotState = { error?: string; sent?: string } | null

const SENT = 'Si el email tiene una cuenta, te hemos enviado un enlace para elegir una contraseña nueva.'

/** The answer is the same whether the account exists or not, so nobody can use it to find out who is registered. */
export async function forgotPassword(_: ForgotState, formData: FormData): Promise<ForgotState> {
  const parsed = emailSchema.safeParse(String(formData.get('email') ?? '').trim())
  if (!parsed.success) return { error: 'Introduce un email válido.' }
  const email = parsed.data.toLowerCase()
  const requestHeaders = await headers()
  const [byEmail, byAddress] = await Promise.all([
    sharedRateLimit(`reset:email:${email}`, 3, WINDOW_SECONDS),
    sharedRateLimit(`reset:address:${clientAddress(requestHeaders)}`, 10, WINDOW_SECONDS),
  ])
  if (!byEmail.allowed || !byAddress.allowed) {
    return { error: 'Demasiados intentos. Espera unos minutos antes de volver a probar.' }
  }
  const host = requestHeaders.get('x-forwarded-host') ?? requestHeaders.get('host')
  const protocol =
    requestHeaders.get('x-forwarded-proto') ?? (host?.startsWith('localhost') ? 'http' : 'https')
  // Without a stored code verifier the link comes back with the tokens in the address (implicit flow), which is what
  // lets the same page serve a reset asked for from the app.
  const supabase = createClient(
    requireEnv('NEXT_PUBLIC_SUPABASE_URL'),
    requireEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'),
    {
      auth: { flowType: 'implicit', persistSession: false, autoRefreshToken: false },
    },
  )
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${protocol}://${host}/reset-password`,
  })
  if (error && error.status && error.status >= 500) {
    return { error: 'No se ha podido enviar el email. Inténtalo de nuevo en unos minutos.' }
  }
  return { sent: SENT }
}
