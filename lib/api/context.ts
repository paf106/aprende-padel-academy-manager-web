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
  let moduleList: Promise<string[]> | null = null
  let members: Promise<{ id: string; firstName: string }[]> | null = null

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

  /** The modules the organization has contracted, read once per request. */
  const modules = () =>
    (moduleList ??= (async () => {
      const { data: rows } = await getSupabaseService()
        .schema('core')
        .from('organization_modules')
        .select('module_id')
        .eq('organization_id', principal.organizationId)
        .eq('enabled', true)
      return (rows ?? []).map((row) => row.module_id as string)
    })())

  const paymentsEnabled = async () => (await modules()).includes('payments')

  /** The students of the account of a student login, which is who they may sign up. */
  const accountMembers = () =>
    (members ??= (async () => {
      if (principal.role !== 'student') return []
      const { data: rows } = await getSupabaseService()
        .schema('core')
        .from('students')
        .select('id, first_name, active')
        .eq('organization_id', principal.organizationId)
        .eq('account_id', principal.accountId)
      const found = (rows ?? []).filter((row) => row.active)
      if (found.length === 0) throw problems.forbidden('Tu cuenta no está activa.')
      return found.map((row) => ({ id: row.id as string, firstName: row.first_name as string }))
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

  return { principal, data, modules, paymentsEnabled, accountMembers, save, today: today() }
}

export type ApiContext = ReturnType<typeof createContext>
