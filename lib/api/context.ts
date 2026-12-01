import { ApiProblem, problems } from '@/lib/api/problem'
import { todayInOrg } from '@/lib/core/dates'
import { dbError } from '@/lib/core/db-error'
import { moduleLabels } from '@/lib/core/labels'
import type { ModuleId } from '@/lib/core/types'
import { activeModules } from '@/lib/modules'
import type { AppData } from '@/lib/data/types'
import { HISTORY_MONTHS, loadAppData } from '@/lib/db/load'
import { diffRows, hasChanges, toRows } from '@/lib/db/mapping'
import { buildSteps } from '@/lib/db/steps'
import { addMonths } from '@/lib/core/calendar-nav'
import type { Principal } from '@/lib/services/types'
import { getSupabaseService } from '@/lib/supabase/service'

export const today = () => todayInOrg()

/** First month with data in memory: older months would silently look empty, so the API refuses them. */
export const oldestMonth = (now = today()) => addMonths(now.slice(0, 7), -HISTORY_MONTHS)

/**
 * Reads of the same organization within a few seconds share one load, so a mobile app that fires several GETs at once
 * (or polls) does not read the whole organization each time. Anything that can write (POST, PUT, PATCH, DELETE) always
 * reads fresh data, because it compares that data with its result, and every save drops the organization's entry.
 */
const SHARED_READ_MS = 3000
const shared = new Map<string, { at: number; data: Promise<AppData> }>()

/** Forgets the shared read of an organization (after it was saved to). */
export const forgetSharedRead = (organizationId: string) => shared.delete(organizationId)

/** The organization data and the module flags are read once per request, and only when a handler asks for them. */
export function createContext(principal: Principal, options: { shareRead?: boolean } = {}) {
  let loaded: Promise<AppData> | null = null
  let moduleList: Promise<ModuleId[]> | null = null
  let members: Promise<{ id: string; firstName: string }[]> | null = null

  const readOrganization = () =>
    loadAppData({ service: { client: getSupabaseService(), organizationId: principal.organizationId } })

  const load = () => {
    if (loaded) return loaded
    const { organizationId } = principal
    if (options.shareRead) {
      const known = shared.get(organizationId)
      if (known && Date.now() - known.at < SHARED_READ_MS) return (loaded = known.data)
    }
    const fresh = readOrganization()
    const entry = { at: Date.now(), data: fresh }
    shared.set(organizationId, entry)
    // A failed read must not be served to the next requests.
    fresh.catch(() => {
      if (shared.get(organizationId) === entry) shared.delete(organizationId)
    })
    return (loaded = fresh)
  }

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
      !current.students.some((s) => s.id === principal.studentId && s.active)
    ) {
      throw problems.forbidden('Tu cuenta no está activa.')
    }
    return current
  }

  /** The modules the organization has contracted, read once per request. */
  const modules = () =>
    (moduleList ??= (async () => {
      const { data: rows, error } = await getSupabaseService()
        .schema('core')
        .from('organization_modules')
        .select('module_id')
        .eq('organization_id', principal.organizationId)
        .eq('enabled', true)
      if (error) throw new Error('could not read the organization modules', { cause: error })
      return activeModules(rows.map((row) => row.module_id))
    })())

  const paymentsEnabled = async () => (await modules()).includes('payments')

  /** The module can be switched off per academy; nobody reads or writes its data then. */
  const requireModule = async (id: ModuleId) => {
    if (!(await modules()).includes(id)) {
      throw new ApiProblem(
        403,
        'module_disabled',
        `El módulo de ${moduleLabels[id].toLowerCase()} no está activado.`,
      )
    }
  }

  /** The student of a student login, which is who they may sign up. */
  const ownStudents = () =>
    (members ??= (async () => {
      if (principal.role !== 'student') return []
      const { data: rows, error } = await getSupabaseService()
        .schema('core')
        .from('students')
        .select('id, first_name, active')
        .eq('organization_id', principal.organizationId)
        .eq('id', principal.studentId)
      if (error) throw dbError('read the student of a login', error)
      const found = rows.filter((row) => row.active)
      if (found.length === 0) throw problems.forbidden('Tu cuenta no está activa.')
      return found.map((row) => ({ id: row.id, firstName: row.first_name }))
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
    forgetSharedRead(principal.organizationId)
    const { error } = await getSupabaseService()
      .rpc('apply_changes_as', {
        p_org: principal.organizationId,
        p_actor: principal.userId,
        p_email: principal.email,
        changes: { steps },
      })
      .then((result) => {
        // A GET that started during the save may have cached the old state.
        forgetSharedRead(principal.organizationId)
        return result
      })
    if (error) {
      console.error('api save failed', { code: error.code, message: error.message })
      throw new ApiProblem(500, 'save_failed', 'No se pudieron guardar los cambios. Inténtalo de nuevo.')
    }
  }

  return { principal, data, modules, paymentsEnabled, requireModule, ownStudents, save, today: today() }
}

export type ApiContext = ReturnType<typeof createContext>
