import { cache } from 'react'
import { getCurrentClaims } from '@/lib/auth'
import { getSupabaseServer } from '@/lib/supabase/server'

export type AdminProfile = { name: string; email: string; organizationName: string }

/** Name, email and academy of the signed-in administrator, for the account menu. Display only: nothing is decided with it. */
export const getAdminProfile = cache(async (): Promise<AdminProfile> => {
  const claims = await getCurrentClaims()
  const email = typeof claims?.email === 'string' ? claims.email : ''
  const meta = claims?.user_metadata as { full_name?: unknown } | undefined
  const stored = typeof meta?.full_name === 'string' ? meta.full_name.trim() : ''
  const supabase = await getSupabaseServer()
  const { data } = await supabase.schema('core').from('organizations').select('name').limit(1).maybeSingle()
  return {
    name: stored || email.split('@')[0] || 'Administrador',
    email,
    organizationName: data?.name ?? 'AprendePadel',
  }
})
