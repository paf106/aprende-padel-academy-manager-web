'use server'

import { getSupabaseServer } from '@/lib/supabase/server'
import { z } from 'zod'
import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { clientAddress, sharedRateLimit } from '@/lib/security/shared-rate-limit'

const ATTEMPTS_PER_EMAIL = 10
const ATTEMPTS_PER_ADDRESS = 30
const WINDOW_SECONDS = 15 * 60

const loginSchema = z.object({ email: z.email(), password: z.string().min(1) })

const TOO_MANY_ATTEMPTS = 'Demasiados intentos. Espera unos minutos antes de volver a probar.'

export async function login(_: string | null, formData: FormData) {
  const result = loginSchema.safeParse({ email: formData.get('email'), password: formData.get('password') })
  if (!result.success) return 'Introduce un email y una contraseña válidos.'
  const address = clientAddress(await headers())
  const [byEmail, byAddress] = await Promise.all([
    sharedRateLimit(`login:email:${result.data.email.toLowerCase()}`, ATTEMPTS_PER_EMAIL, WINDOW_SECONDS),
    sharedRateLimit(`login:address:${address}`, ATTEMPTS_PER_ADDRESS, WINDOW_SECONDS),
  ])
  if (!byEmail.allowed || !byAddress.allowed) return TOO_MANY_ATTEMPTS
  const supabase = await getSupabaseServer()
  const { error } = await supabase.auth.signInWithPassword(result.data)
  if (error) return 'No se ha podido iniciar sesión. Revisa tus credenciales.'
  redirect('/')
}

export async function logout() {
  const supabase = await getSupabaseServer()
  await supabase.auth.signOut({ scope: 'local' })
  redirect('/login')
}
