'use server'

import { requireAdmin } from '@/lib/auth'
import { detectImageType, IMAGE_TYPES, MAX_IMAGE_BYTES } from '@/lib/core/image'
import { getEnabledModules } from '@/lib/enabled-modules'
import { tournamentSchema, validateMerged, type TournamentInput } from '@/lib/tournaments/schema'
import {
  createTournament,
  deleteTournament,
  enroll,
  getTournament,
  inputOf,
  pairEntries,
  removeEntry,
  removePlayer,
  setEntryStatus,
  setTournamentStatus,
  updateTournament,
  type Failure,
  type NewPlayer,
  type Who,
} from '@/lib/tournaments/service'
import type { EntryStatus } from '@/lib/tournaments/types'
import { getSupabaseServer } from '@/lib/supabase/server'

export type ActionResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; error: string; /** Messages by form field. */ errors?: Record<string, string> }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** The signed-in admin, if the organization has the module. */
async function admin(): Promise<Who | null> {
  const claims = await requireAdmin()
  const organizationId = claims.app_metadata?.organization_id
  if (typeof organizationId !== 'string') return null
  if (!(await getEnabledModules()).includes('tournaments')) return null
  return {
    organizationId,
    userId: claims.sub as string,
    email: typeof claims.email === 'string' ? claims.email : '',
  }
}

const denied = { ok: false, error: 'El módulo de torneos no está activado.' } as const
const invalidValue = { ok: false, error: 'El valor no es válido.' } as const
const invalidId = { ok: false, error: 'El identificador no es válido.' } as const

const fromFailure = (failure: Failure): { ok: false; error: string; errors?: Record<string, string> } => ({
  ok: false,
  error: failure.message,
  ...(failure.code === 'club_not_found' ? { errors: { clubId: failure.message } } : {}),
})

function fieldErrors(issues: readonly { path: PropertyKey[]; message: string }[]) {
  const errors: Record<string, string> = {}
  for (const issue of issues) errors[String(issue.path[0] ?? '_')] ??= issue.message
  return errors
}

export async function createTournamentAction(input: TournamentInput): Promise<ActionResult<{ id: string }>> {
  const who = await admin()
  if (!who) return denied
  const parsed = tournamentSchema.safeParse(input)
  if (!parsed.success)
    return { ok: false, error: 'Revisa los datos del torneo.', errors: fieldErrors(parsed.error.issues) }
  const result = await createTournament(who, parsed.data)
  return result.ok ? { ok: true, data: { id: result.data.id } } : fromFailure(result)
}

export async function updateTournamentAction(
  id: string,
  patch: Partial<TournamentInput>,
): Promise<ActionResult> {
  const who = await admin()
  if (!who) return denied
  if (!UUID.test(id)) return invalidId
  const current = await getTournament(who.organizationId, id)
  if (!current) return { ok: false, error: 'No encontramos el torneo.' }
  const merged = validateMerged(inputOf(current), patch)
  if (!merged.success)
    return { ok: false, error: 'Revisa los datos del torneo.', errors: fieldErrors(merged.error.issues) }
  const result = await updateTournament(who, id, merged.data)
  return result.ok ? { ok: true, data: null } : fromFailure(result)
}

export async function setTournamentStatusAction(
  id: string,
  status: 'open' | 'cancelled',
  reason?: string,
): Promise<ActionResult> {
  const who = await admin()
  if (!who) return denied
  if (!UUID.test(id)) return invalidId
  if (status !== 'open' && status !== 'cancelled') return invalidValue
  if (reason !== undefined && (typeof reason !== 'string' || reason.length > 500)) return invalidValue
  const result = await setTournamentStatus(who, id, status, reason)
  return result.ok ? { ok: true, data: null } : fromFailure(result)
}

export async function deleteTournamentAction(id: string): Promise<ActionResult> {
  const who = await admin()
  if (!who) return denied
  if (!UUID.test(id)) return invalidId
  const result = await deleteTournament(who, id)
  return result.ok ? { ok: true, data: null } : fromFailure(result)
}

/** The admin signs up students or people from outside. */
export async function addEntryAction(
  id: string,
  players: NewPlayer[],
): Promise<ActionResult<{ status: EntryStatus }>> {
  const who = await admin()
  if (!who) return denied
  if (!UUID.test(id) || players.length < 1 || players.length > 2) return invalidId
  const clean = players.map((p) => ({
    studentId: p.studentId && UUID.test(p.studentId) ? p.studentId : undefined,
    guestName: p.guestName?.trim().slice(0, 120) || undefined,
    guestPhone: p.guestPhone?.trim().slice(0, 24) || undefined,
  }))
  if (clean.some((p) => Boolean(p.studentId) === Boolean(p.guestName))) {
    return { ok: false, error: 'Indica un alumno o el nombre de la persona.' }
  }
  const result = await enroll(who, id, clean)
  return result.ok ? { ok: true, data: { status: result.data.status } } : fromFailure(result)
}

export async function removePlayerAction(
  id: string,
  playerId: string,
): Promise<ActionResult<{ promoted: number }>> {
  const who = await admin()
  if (!who) return denied
  if (!UUID.test(id) || !UUID.test(playerId)) return invalidId
  const result = await removePlayer(who, id, playerId)
  return result.ok ? { ok: true, data: result.data } : fromFailure(result)
}

export async function removeEntryAction(
  id: string,
  entryId: string,
): Promise<ActionResult<{ promoted: number }>> {
  const who = await admin()
  if (!who) return denied
  if (!UUID.test(id) || !UUID.test(entryId)) return invalidId
  const result = await removeEntry(who, id, entryId)
  return result.ok ? { ok: true, data: result.data } : fromFailure(result)
}

export async function pairEntriesAction(id: string, a: string, b: string): Promise<ActionResult> {
  const who = await admin()
  if (!who) return denied
  if (!UUID.test(id) || !UUID.test(a) || !UUID.test(b)) return invalidId
  const result = await pairEntries(who, id, a, b)
  return result.ok ? { ok: true, data: null } : fromFailure(result)
}

export async function setEntryStatusAction(
  id: string,
  entryId: string,
  status: EntryStatus,
): Promise<ActionResult> {
  const who = await admin()
  if (!who) return denied
  if (!UUID.test(id) || !UUID.test(entryId)) return invalidId
  if (status !== 'confirmed' && status !== 'waitlist') return invalidValue
  const result = await setEntryStatus(who, id, entryId, status)
  return result.ok ? { ok: true, data: null } : fromFailure(result)
}

const extensions: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }

/** Stores a poster (already scaled down in the browser) and returns its public URL. */
export async function uploadTournamentPoster(
  dataUrl: string,
): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const who = await admin()
  if (!who) return denied
  const match = /^data:(image\/[a-z]+);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl)
  if (!match || !(IMAGE_TYPES as readonly string[]).includes(match[1]))
    return { ok: false, error: 'Usa una imagen JPG, PNG o WebP' }
  const bytes = Buffer.from(match[2], 'base64')
  if (bytes.byteLength > MAX_IMAGE_BYTES) return { ok: false, error: 'La imagen no puede superar los 5 MB' }
  const type = detectImageType(bytes)
  if (!type || type !== match[1]) return { ok: false, error: 'El archivo no es una imagen válida' }
  const supabase = await getSupabaseServer()
  const path = `${who.organizationId}/${crypto.randomUUID()}.${extensions[type]}`
  const { error } = await supabase.storage
    .from('tournament-posters')
    .upload(path, bytes, { contentType: type })
  if (error) {
    console.error('uploadTournamentPoster failed', { message: error.message })
    return { ok: false, error: 'No se pudo subir el cartel. Inténtalo de nuevo.' }
  }
  return { ok: true, url: supabase.storage.from('tournament-posters').getPublicUrl(path).data.publicUrl }
}
