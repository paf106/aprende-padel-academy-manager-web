import { addMonths } from '@/lib/core/calendar-nav'
import { localTodayInTimeZone } from '@/lib/core/dates'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { AppData } from '@/lib/data/types'
import { fromRows, orderColumns, TABLES, tableName, type Row, type TableRows } from '@/lib/db/mapping'
import { getSupabaseServer } from '@/lib/supabase/server'

const PAGE = 1000

/** How far back classes, charges and payments are loaded: the billing history shows at most 14 months. */
export const HISTORY_MONTHS = 14

type LoadOptions = {
  today?: string
  /** For code that already checked who is asking and reads with the service role: the organization to read. */
  service?: { client: SupabaseClient; organizationId: string }
}

/**
 * Reads every table of an organization. With the user's session, row level security filters the rows; with the
 * service role every query is filtered by the organization explicitly.
 */
export async function loadAppData(options: LoadOptions = {}): Promise<AppData> {
  const today = options.today ?? localTodayInTimeZone('Europe/Madrid')
  const fromMonth = addMonths(today.slice(0, 7), -HISTORY_MONTHS)
  const since = { date: `${fromMonth}-01`, month: fromMonth }
  const supabase = options.service?.client ?? (await getSupabaseServer())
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
        if (error) {
          console.error('loadAppData failed', {
            table: tableName(spec),
            code: error.code,
            message: error.message,
          })
          throw new Error(
            'No se pudieron leer los datos de la organización. Inténtalo de nuevo en unos minutos.',
          )
        }
        rows.push(...(data as unknown as Row[]).map(({ session: _session, ...row }) => row))
        if (data.length < PAGE) break
      }
      return [tableName(spec), rows] as const
    }),
  )
  return fromRows(Object.fromEntries(entries) as TableRows)
}
