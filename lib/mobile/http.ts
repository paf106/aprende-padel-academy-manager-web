import { createClient } from '@supabase/supabase-js'
import { localTodayInTimeZone } from '@/lib/core/dates'
import type { AppData } from '@/lib/data/types'
import { loadAppData } from '@/lib/db/load'
import { diffRows, hasChanges, toRows } from '@/lib/db/mapping'
import { buildSteps } from '@/lib/db/steps'
import type { ActionResult, Principal } from '@/lib/mobile/types'
import { getSupabaseService } from '@/lib/supabase/service'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const today = () => localTodayInTimeZone('Europe/Madrid')

export function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
}
export const errorResponse = (status: number, error: string) => json({ error }, status)

/**
 * Verifies the bearer token of the mobile app and reads who is calling. Only teachers and students of an
 * organization are accepted; the ids come from app_metadata, which users cannot edit.
 */
export async function authenticate(request: Request): Promise<Principal | null> {
  const token = request.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1]
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!token || !url || !key) return null
  const auth = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }).auth
  const { data, error } = await auth.getClaims(token)
  const claims = data?.claims
  if (error || !claims?.sub) return null
  const meta = claims.app_metadata as Record<string, unknown> | undefined
  const organizationId = meta?.organization_id
  if (typeof organizationId !== 'string' || !UUID.test(organizationId)) return null
  const base = {
    userId: claims.sub,
    email: typeof claims.email === 'string' ? claims.email : '',
    organizationId,
  }
  if (meta?.role === 'teacher' && typeof meta.teacher_id === 'string' && UUID.test(meta.teacher_id)) {
    return { role: 'teacher', ...base, teacherId: meta.teacher_id }
  }
  if (meta?.role === 'student' && typeof meta.account_id === 'string' && UUID.test(meta.account_id)) {
    return { role: 'student', ...base, accountId: meta.account_id }
  }
  return null
}

export const loadFor = (principal: Principal) =>
  loadAppData({ service: { client: getSupabaseService(), organizationId: principal.organizationId } })

/** The payments module is on for the organization. */
export async function paymentsEnabled(principal: Principal) {
  const { data } = await getSupabaseService()
    .schema('core')
    .from('organization_modules')
    .select('enabled')
    .eq('organization_id', principal.organizationId)
    .eq('module_id', 'payments')
    .maybeSingle()
  return Boolean(data?.enabled)
}

/** Whether the person still belongs to the academy: an inactive teacher or an account without active students is out. */
export function isActive(data: AppData, principal: Principal) {
  if (principal.role === 'teacher') return data.teachers.some((t) => t.id === principal.teacherId && t.active)
  return data.students.some((s) => s.accountId === principal.accountId && s.active)
}

/** Saves what an action changed, in one transaction, recording who did it. */
export async function commit(principal: Principal, before: AppData, after: AppData) {
  const changes = diffRows(toRows(before), toRows(after))
  if (!hasChanges(changes)) return null
  const steps = buildSteps(changes).map((step) =>
    step.table === 'payments.payments'
      ? {
          ...step,
          rows: step.rows.map((row) => ({
            ...row,
            created_by: principal.userId,
            created_by_email: principal.email,
          })),
        }
      : step,
  )
  const { error } = await getSupabaseService().rpc('apply_changes_as', {
    p_org: principal.organizationId,
    p_actor: principal.userId,
    p_email: principal.email,
    changes: { steps },
  })
  if (error) {
    console.error('mobile commit failed', { code: error.code, message: error.message })
    return 'No se pudieron guardar los cambios. Inténtalo de nuevo.'
  }
  return null
}

type Context = { principal: Principal; data: AppData }

/** Common flow of every endpoint: authenticate, load the organization data and answer with JSON, hiding internals. */
export async function handle(
  request: Request,
  run: (context: Context) => Promise<Response>,
): Promise<Response> {
  try {
    const principal = await authenticate(request)
    if (!principal) return errorResponse(401, 'Inicia sesión para continuar.')
    const data = await loadFor(principal)
    if (!isActive(data, principal)) return errorResponse(403, 'Tu cuenta no está activa.')
    return await run({ principal, data })
  } catch (error) {
    console.error('mobile api failed', error)
    return errorResponse(500, 'Ha ocurrido un error. Inténtalo de nuevo.')
  }
}

/** Saves the result of an action and answers with the outcome. */
export async function respondWith(
  principal: Principal,
  before: AppData,
  result: ActionResult<AppData>,
  onSaved: (after: AppData) => unknown,
) {
  if (!result.ok) return errorResponse(result.status, result.error)
  const failure = await commit(principal, before, result.data)
  if (failure) return errorResponse(500, failure)
  return json(onSaved(result.data))
}
