import { cache } from 'react'
import { redirect } from 'next/navigation'
import { signRevocation } from '@/lib/security/revocation'
import { IdentityChangedError, confirmStillAllowed } from '@/lib/security/identity'
import { getSupabaseServer } from '@/lib/supabase/server'

export const getCurrentClaims = cache(async () => {
  const supabase = await getSupabaseServer()
  const { data, error } = await supabase.auth.getClaims()
  if (error || !data?.claims) return null
  return data.claims
})

export async function requireAdmin() {
  const claims = await getCurrentClaims()
  if (claims?.app_metadata?.role !== 'admin') redirect('/login')
  return claims
}

export async function requirePlatformAdmin() {
  const claims = await getCurrentClaims()
  if (claims?.app_metadata?.is_platform_admin !== true) redirect('/login')
  return claims
}

export type AdminIdentity = { organizationId: string; userId: string; email: string }

/**
 * The signed-in administrator, or null. The token can stay valid for an hour after the role was taken away, and the
 * actions that write with the service client (which skips row-level security) must not wait for it to expire: like the
 * API, the current role is read again at most once a minute.
 */
export async function currentAdmin(): Promise<AdminIdentity | null> {
  const claims = await getCurrentClaims()
  const organizationId = claims?.app_metadata?.organization_id
  if (claims?.app_metadata?.role !== 'admin' || typeof organizationId !== 'string' || !claims.sub) return null
  const identity = {
    organizationId,
    userId: claims.sub,
    email: typeof claims.email === 'string' ? claims.email : '',
  }
  try {
    await confirmStillAllowed({ role: 'admin', ...identity })
  } catch (error) {
    // Only a changed identity means "not an admin"; an outage must be seen as one, not as a refusal.
    if (error instanceof IdentityChangedError) return null
    throw error
  }
  return identity
}

export async function requireAdminOrg(): Promise<AdminIdentity> {
  const admin = await currentAdmin()
  // The proxy signs the person out when it sees this, so a removed administrator does not bounce between / and /login.
  if (!admin) {
    const claims = await getCurrentClaims()
    const proof = claims?.sub ? `&r=${signRevocation(claims.sub)}` : ''
    redirect(`/login?error=unauthorized${proof}`)
  }
  return admin
}
