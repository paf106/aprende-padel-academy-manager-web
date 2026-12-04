import { dbError } from '@/lib/core/db-error'
import { isUuid } from '@/lib/core/uuid'
import type { Principal } from '@/lib/services/types'
import { getSupabaseService } from '@/lib/supabase/service'

/** The token no longer matches who the user is now: the role was taken away, the user is banned or gone, or moved. */
export class IdentityChangedError extends Error {
  constructor() {
    super('The token no longer matches the current identity of the user')
    this.name = 'IdentityChangedError'
  }
}

const CONFIRM_MS = 60_000
const confirmed = new Map<string, number>()
export const resetConfirmed = () => confirmed.clear()

/**
 * A token stays valid for up to an hour, but the role lives in the user's app_metadata and can be taken away sooner.
 * Once a minute per user, the current metadata is read again; if the role, the organization or the account changed, or
 * the user is gone or banned, it throws `IdentityChangedError`. If the lookup itself fails (an outage), that is not the
 * user's fault: the error is thrown as it is, so nobody is signed out because of a service failure.
 */
export async function confirmStillAllowed(principal: Principal) {
  const now = Date.now()
  const last = confirmed.get(principal.userId)
  if (last && now - last < CONFIRM_MS) return
  const { data, error } = await getSupabaseService().auth.admin.getUserById(principal.userId)
  if (error && error.status !== 404 && error.code !== 'user_not_found') {
    throw dbError('read the current identity of a user', error)
  }
  if (error || !data.user) {
    confirmed.delete(principal.userId)
    throw new IdentityChangedError()
  }
  const user = data.user
  const meta = user.app_metadata as Record<string, unknown> | undefined
  const banned = user.banned_until && new Date(user.banned_until).getTime() > now
  if (banned || !sameIdentity(principal, meta)) {
    confirmed.delete(principal.userId)
    throw new IdentityChangedError()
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

/** What a server action answers when the session ended: the screen keeps what was typed and says so (it is not a redirect). */
export const SESSION_EXPIRED = 'Tu sesión ha caducado. Vuelve a entrar y repite la acción.'
