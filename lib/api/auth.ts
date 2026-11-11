import { createClient } from '@supabase/supabase-js'
import { problems } from '@/lib/api/problem'
import type { Principal } from '@/lib/services/types'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const isUuid = (value: unknown): value is string => typeof value === 'string' && UUID.test(value)

/**
 * Verifies the bearer token and reads who is calling. The role and the ids come from app_metadata, which users cannot
 * edit: admins and teachers of an organization, and the billing account of a student login.
 */
export async function authenticate(request: Request): Promise<Principal> {
  const token = request.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1]
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!token || !url || !key) throw problems.unauthenticated()
  const auth = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }).auth
  const { data, error } = await auth.getClaims(token)
  const claims = data?.claims
  if (error || !claims?.sub) throw problems.unauthenticated()
  const meta = claims.app_metadata as Record<string, unknown> | undefined
  const organizationId = meta?.organization_id
  if (!isUuid(organizationId)) throw problems.forbidden('Esta cuenta no pertenece a ninguna academia.')
  const base = {
    userId: claims.sub,
    email: typeof claims.email === 'string' ? claims.email : '',
    organizationId,
  }
  if (meta?.role === 'admin') return { role: 'admin', ...base }
  if (meta?.role === 'teacher' && isUuid(meta.teacher_id))
    return { role: 'teacher', ...base, teacherId: meta.teacher_id }
  if (meta?.role === 'student' && isUuid(meta.account_id))
    return { role: 'student', ...base, accountId: meta.account_id }
  throw problems.forbidden('Esta cuenta no tiene acceso a la API.')
}
