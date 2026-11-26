import { createClient } from '@supabase/supabase-js'
import { ApiProblem, problems } from '@/lib/api/problem'
import { getSupabaseService } from '@/lib/supabase/service'
import type { Principal } from '@/lib/services/types'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const isUuid = (value: unknown): value is string => typeof value === 'string' && UUID.test(value)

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
  const principal = await principalFromClaims(claims)
  await confirmStillAllowed(principal)
  return principal
}

const CONFIRM_MS = 60_000
const confirmed = new Map<string, number>()
export const resetConfirmed = () => confirmed.clear()

/**
 * A token stays valid for up to an hour, but the role lives in the user's app_metadata and can be taken away sooner.
 * Once a minute per user, the current metadata is read again; if the role, the organization or the account changed, or
 * the user is gone or banned, the token is refused.
 */
export async function confirmStillAllowed(principal: Principal) {
  const now = Date.now()
  const last = confirmed.get(principal.userId)
  if (last && now - last < CONFIRM_MS) return
  const { data, error } = await getSupabaseService().auth.admin.getUserById(principal.userId)
  if (error || !data.user) throw problems.unauthenticated()
  const user = data.user
  const meta = user.app_metadata as Record<string, unknown> | undefined
  const banned = user.banned_until && new Date(user.banned_until).getTime() > now
  if (banned || !sameIdentity(principal, meta)) {
    confirmed.delete(principal.userId)
    throw problems.unauthenticated()
  }
  confirmed.set(principal.userId, now)
  if (confirmed.size > 5000)
    for (const [id, at] of confirmed) if (now - at >= CONFIRM_MS) confirmed.delete(id)
}

/** The role, the organization and the teacher, student or account a login points at must still be what the token says. */
export function sameIdentity(principal: Principal, meta: Record<string, unknown> | undefined) {
  if (meta?.role !== principal.role || meta?.organization_id !== principal.organizationId) return false
  if (principal.role === 'teacher') return meta.teacher_id === principal.teacherId
  if (principal.role === 'student') {
    // Older logins carry no student_id: the student was worked out from the account, so only the account is compared.
    return (
      meta.account_id === principal.accountId &&
      (!isUuid(meta.student_id) || meta.student_id === principal.studentId)
    )
  }
  return true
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
  if (data?.length === 1) return data[0].id
  throw new ApiProblem(
    403,
    'student_not_linked',
    'Tu acceso no indica qué alumno eres. Pide a la academia que lo configure.',
  )
}
