'use server'

import { z } from 'zod'
import { currentAdmin } from '@/lib/auth'
import { TABLES, tableName, type Changes, type Row } from '@/lib/db/mapping'
import { isUploadedClubPhoto } from '@/lib/classes/club-schema'
import { buildSteps } from '@/lib/db/steps'
import { getSupabaseServer } from '@/lib/supabase/server'
import { isUuid } from '@/lib/core/uuid'

/** The shape of what the browser sends, checked on the server because anyone can call a server action. */
const MAX_ROWS = 5000
const rowSchema = z.record(z.string(), z.unknown())
const changesSchema = z.object({
  deletes: z.record(z.string(), z.array(rowSchema).max(MAX_ROWS)),
  upserts: z.record(z.string(), z.array(rowSchema).max(MAX_ROWS)),
})

/** `expired`: the session ended; the browser keeps what the person typed and offers to sign in again. */
export type PersistResult = { ok: true } | { ok: false; error: string; expired?: true }

function invalidId(rows: Row[]) {
  for (const row of rows) {
    for (const [column, value] of Object.entries(row)) {
      if (typeof value === 'string' && (column === 'id' || column.endsWith('_id')) && !isUuid(value)) {
        return `${column} no es un identificador válido`
      }
    }
  }
  return null
}

/** What the user is told when the database refuses a change; the real error only goes to the server log. */
function friendlyError(code: string | undefined) {
  if (code === '23503')
    return 'Hay datos que dependen de este registro, o que aún no existen. Recarga la página e inténtalo de nuevo.'
  if (code === '23505') return 'Ya existe un registro igual. Recarga la página e inténtalo de nuevo.'
  if (code === '42501') return 'No tienes permiso para guardar estos cambios.'
  return 'No se pudieron guardar los cambios. Recarga la página e inténtalo de nuevo.'
}

/**
 * Saves the rows that changed on the client in one transaction (`public.apply_changes`). The function runs as the
 * signed-in user, so row level security decides what is allowed, and organization_id always comes from the session.
 */
export async function persistChanges(input: Changes): Promise<PersistResult> {
  // The current role, not just the token: a removed administrator must not keep saving for up to an hour.
  const admin = await currentAdmin().catch((error: unknown) => {
    console.error('apply_changes: the role could not be checked', error)
    return undefined
  })
  if (admin === undefined) return { ok: false, error: 'No se pudo comprobar tu sesión. Inténtalo de nuevo.' }
  if (!admin) return { ok: false, error: 'Tu sesión ha caducado.', expired: true }
  const shape = changesSchema.safeParse(input)
  if (!shape.success) return { ok: false, error: 'Los cambios no son válidos.' }
  const changes = shape.data as Changes

  const known = new Set(TABLES.map(tableName))
  for (const name of [...Object.keys(changes.deletes), ...Object.keys(changes.upserts)]) {
    if (!known.has(name)) return { ok: false, error: 'Los cambios no son válidos.' }
  }
  for (const rows of [...Object.values(changes.upserts), ...Object.values(changes.deletes)]) {
    if (invalidId(rows)) return { ok: false, error: 'Los cambios no son válidos.' }
  }

  // The photo of a venue is a link the mobile app opens: only a file of this organization's own storage is accepted.
  for (const row of changes.upserts['core.clubs'] ?? []) {
    if (typeof row.photo === 'string' && !isUploadedClubPhoto(row.photo, admin.organizationId)) {
      return { ok: false, error: 'La foto de la sede no es válida. Súbela de nuevo.' }
    }
  }

  const steps = buildSteps(changes)
  if (steps.length === 0) return { ok: true }

  const supabase = await getSupabaseServer()
  const { error } = await supabase.rpc('apply_changes', { changes: { steps } })
  if (error) {
    console.error('apply_changes failed', {
      code: error.code,
      message: error.message,
      details: error.details,
    })
    return { ok: false, error: friendlyError(error.code) }
  }
  return { ok: true }
}
