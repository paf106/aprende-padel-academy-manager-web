import { ApiProblem, problems } from '@/lib/api/problem'
import { localTodayInTimeZone } from '@/lib/core/dates'
import type { AppData } from '@/lib/data/types'
import { HISTORY_MONTHS, loadAppData } from '@/lib/db/load'
import { diffRows, hasChanges, toRows } from '@/lib/db/mapping'
import { buildSteps } from '@/lib/db/steps'
import { addMonths } from '@/lib/core/calendar-nav'
import type { Principal } from '@/lib/services/types'
import { getSupabaseService } from '@/lib/supabase/service'

export const today = () => localTodayInTimeZone('Europe/Madrid')

/** First month with data in memory: older months would silently look empty, so the API refuses them. */
export const oldestMonth = (now = today()) => addMonths(now.slice(0, 7), -HISTORY_MONTHS)

/** The organization data and the module flags are read once per request, and only when a handler asks for them. */
export function createContext(principal: Principal) {
  let loaded: Promise<AppData> | null = null
  let payments: Promise<boolean> | null = null

  const load = () =>
    (loaded ??= loadAppData({
      service: { client: getSupabaseService(), organizationId: principal.organizationId },
    }))

  async function data() {
    const current = await load()
    if (
      principal.role === 'teacher' &&
      !current.teachers.some((t) => t.id === principal.teacherId && t.active)
    ) {
      throw problems.forbidden('Tu cuenta no está activa.')
    }
    if (
      principal.role === 'student' &&
      !current.students.some((s) => s.accountId === principal.accountId && s.active)
    ) {
      throw problems.forbidden('Tu cuenta no está activa.')
    }
    return current
  }

  const paymentsEnabled = () =>
    (payments ??= (async () => {
      const { data: row } = await getSupabaseService()
        .schema('core')
        .from('organization_modules')
        .select('enabled')
        .eq('organization_id', principal.organizationId)
        .eq('module_id', 'payments')
        .maybeSingle()
      return Boolean(row?.enabled)
    })())

  /** Saves what changed between two states in one transaction, recording who did it. */
  async function save(before: AppData, after: AppData) {
    const changes = diffRows(toRows(before), toRows(after))
    if (!hasChanges(changes)) return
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
      console.error('api save failed', { code: error.code, message: error.message })
      throw new ApiProblem(500, 'save_failed', 'No se pudieron guardar los cambios. Inténtalo de nuevo.')
    }
  }

  return { principal, data, paymentsEnabled, save, today: today() }
}

export type ApiContext = ReturnType<typeof createContext>
