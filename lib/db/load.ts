import { addMonths } from '@/lib/core/calendar-nav'
import { MAX_HISTORY_MONTHS } from '@/lib/data/billing'
import { localTodayInTimeZone } from '@/lib/core/dates'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { AppData } from '@/lib/data/types'
import { fromRows, orderColumns, TABLES, tableName, type Row, type TableRows } from '@/lib/db/mapping'
import { getCurrentClaims } from '@/lib/auth'
import { getSupabaseServer } from '@/lib/supabase/server'

const PAGE = 1000

/** How far back classes, charges and payments are loaded: the whole billing history. */
export const HISTORY_MONTHS = MAX_HISTORY_MONTHS

type LoadOptions = {
  today?: string
  /** For code that already checked who is asking and reads with the service role: the organization to read. */
  service?: { client: SupabaseClient; organizationId: string }
}

/** The database has no load_app_data yet (the migration is not applied): fall back to one query per table. */
const isMissingFunction = (error: { code?: string }) => error.code === 'PGRST202' || error.code === '42883'

/**
 * Reads every table of an organization. With the user's session, row level security filters the rows; with the
 * service role every query is filtered by the organization explicitly. One database function returns everything in a
 * single round trip; without it, each table is read with its own query.
 */
export async function loadAppData(options: LoadOptions = {}): Promise<AppData> {
  const today = options.today ?? localTodayInTimeZone('Europe/Madrid')
  const fromMonth = addMonths(today.slice(0, 7), -HISTORY_MONTHS)
  const since = { date: `${fromMonth}-01`, month: fromMonth }
  const supabase = options.service?.client ?? (await getSupabaseServer())
  const organizationId = options.service?.organizationId ?? (await currentOrganizationId())
  if (organizationId) {
    const { data, error } = await supabase.rpc('load_app_data', {
      p_org: organizationId,
      p_from_date: since.date,
      p_from_month: since.month,
    })
    if (!error && data) return fromRows(data as TableRows)
    if (error && !isMissingFunction(error)) throw loadFailed('load_app_data', error)
  }
  return loadPerTable(supabase, options, since)
}

async function currentOrganizationId() {
  const organizationId = (await getCurrentClaims())?.app_metadata?.organization_id
  return typeof organizationId === 'string' ? organizationId : null
}

function loadFailed(table: string, error: { code?: string; message: string }) {
  console.error('loadAppData failed', { table, code: error.code, message: error.message })
  return new Error('No se pudieron leer los datos de la organización. Inténtalo de nuevo en unos minutos.')
}

async function loadPerTable(
  supabase: SupabaseClient,
  options: LoadOptions,
  since: { date: string; month: string },
): Promise<AppData> {
  const entries = await Promise.all(
    TABLES.map(async (spec) => {
      const rows: Row[] = []
      for (let from = 0; ; from += PAGE) {
        let query = supabase
          .schema(spec.schema)
          .from(spec.table)
          .select(spec.window?.select ?? '*')
        if (options.service) query = query.eq('organization_id', options.service.organizationId)
        if (spec.window) query = query.gte(spec.window.column, since[spec.window.unit])
        for (const column of orderColumns(spec)) query = query.order(column)
        const { data, error } = await query.range(from, from + PAGE - 1)
        if (error) throw loadFailed(tableName(spec), error)
        rows.push(...(data as unknown as Row[]).map(({ session: _session, ...row }) => row))
        if (data.length < PAGE) break
      }
      return [tableName(spec), rows] as const
    }),
  )
  return fromRows(Object.fromEntries(entries) as TableRows)
}
