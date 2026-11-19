import { createClient } from '@supabase/supabase-js'
import { ApiProblem, problems } from '@/lib/api/problem'
import { getSupabaseService } from '@/lib/supabase/service'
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
  return principalFromClaims(claims)
}

type Claims = { sub: string; email?: unknown; app_metadata?: unknown }

/** Turns verified token claims into who is calling. Pure apart from the lookup of a legacy student login. */
export async function principalFromClaims(
  claims: Claims,
  findStudent: (organizationId: string, accountId: string) => Promise<string> = soleStudent,
): Promise<Principal> {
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
  if (meta?.role === 'student' && isUuid(meta.account_id)) {
    const studentId = isUuid(meta.student_id)
      ? meta.student_id
      : await findStudent(organizationId, meta.account_id)
    return { role: 'student', ...base, accountId: meta.account_id, studentId }
  }
  throw problems.forbidden('Esta cuenta no tiene acceso a la API.')
}

/**
 * Logins made before each login pointed at one student only know their billing account. If the account has a single
 * active student, that is who it is; with several, the academy has to link the login to one of them again.
 */
async function soleStudent(organizationId: string, accountId: string) {
  const { data } = await getSupabaseService()
    .schema('core')
    .from('students')
    .select('id')
    .eq('organization_id', organizationId)
    .eq('account_id', accountId)
    .eq('active', true)
  if (data?.length === 1) return data[0].id as string
  throw new ApiProblem(
    403,
    'student_not_linked',
    'Tu acceso no indica qué alumno eres. Pide a la academia que lo configure.',
  )
}
