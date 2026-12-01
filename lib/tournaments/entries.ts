import { dbError } from '@/lib/core/db-error'
import { db, fail, type Failure, type Result, type Who } from '@/lib/tournaments/store'
import { getSupabaseService } from '@/lib/supabase/service'
import type { EntryStatus } from '@/lib/tournaments/types'

type RpcError = { code?: string; message: string }

function mapRpcError(error: RpcError, entity: string): Failure {
  if (error.code === 'P0002') return fail('not_found', `No encontramos ${entity}.`)
  if (error.code === '23505') return fail('already_enrolled', 'Esta persona ya está apuntada a este torneo.')
  if (error.code === 'P0003') return fail('student_not_found', 'No encontramos al alumno.')
  if (error.code === '22023') return fail('invalid', 'Los datos de la inscripción no son válidos.')
  if (error.code === 'P0001') {
    return error.message.includes('cancelled')
      ? fail('cancelled', 'El torneo está cancelado.')
      : fail('cannot_pair', 'No se pueden emparejar: deben estar los dos sin pareja y con el mismo estado.')
  }
  console.error('tournament rpc failed', { code: error.code, message: error.message })
  return fail('failed', 'No se pudo guardar el cambio. Inténtalo de nuevo.')
}

export type NewPlayer = { studentId?: string; guestName?: string; guestPhone?: string }

/** Signs people up (one, or two for a pair). The places are counted inside the database, under a lock. */
export async function enroll(
  who: Who,
  eventId: string,
  players: NewPlayer[],
): Promise<Result<{ entryId: string; status: EntryStatus; playerIds: string[] }>> {
  const { data, error } = await db().rpc('enroll', {
    p_org: who.organizationId,
    p_event: eventId,
    p_actor: who.userId,
    p_email: who.email,
    p_players: players.map((p) => ({
      student_id: p.studentId ?? null,
      guest_name: p.guestName ?? null,
      guest_phone: p.guestPhone ?? null,
    })),
  })
  if (error) return mapRpcError(error, 'el torneo')
  const row = (data as { r_entry_id: string; r_status: EntryStatus; r_player_ids: string[] }[])[0]
  return { ok: true, data: { entryId: row.r_entry_id, status: row.r_status, playerIds: row.r_player_ids } }
}

const args = (who: Who, eventId: string) => ({
  p_org: who.organizationId,
  p_event: eventId,
  p_actor: who.userId,
  p_email: who.email,
})

export async function removePlayer(
  who: Who,
  eventId: string,
  playerId: string,
): Promise<Result<{ promoted: number }>> {
  const { data, error } = await db().rpc('remove_player', { ...args(who, eventId), p_player: playerId })
  return error ? mapRpcError(error, 'al participante') : { ok: true, data: { promoted: data as number } }
}

export async function removeEntry(
  who: Who,
  eventId: string,
  entryId: string,
): Promise<Result<{ promoted: number }>> {
  const { data, error } = await db().rpc('remove_entry', { ...args(who, eventId), p_entry: entryId })
  return error ? mapRpcError(error, 'la inscripción') : { ok: true, data: { promoted: data as number } }
}

export async function pairEntries(
  who: Who,
  eventId: string,
  a: string,
  b: string,
): Promise<Result<{ entryId: string }>> {
  const { data, error } = await db().rpc('pair_entries', { ...args(who, eventId), p_a: a, p_b: b })
  return error ? mapRpcError(error, 'la inscripción') : { ok: true, data: { entryId: data as string } }
}

export async function setEntryStatus(
  who: Who,
  eventId: string,
  entryId: string,
  status: EntryStatus,
): Promise<Result<null>> {
  const { error } = await db().rpc('set_entry_status', {
    ...args(who, eventId),
    p_entry: entryId,
    p_status: status,
  })
  return error ? mapRpcError(error, 'la inscripción') : { ok: true, data: null }
}

/** Active students whose name starts with the text, for choosing a partner. First name and the initial of the surname. */
export async function searchStudents(
  organizationId: string,
  text: string,
  excludeIds: readonly string[],
  limit = 10,
) {
  const like = `%${text.replace(/[%_,()"\.*:]/g, ' ').trim()}%`
  const { data, error } = await getSupabaseService()
    .schema('core')
    .from('students')
    .select('id, first_name, last_name')
    .eq('organization_id', organizationId)
    .eq('active', true)
    .or(`first_name.ilike.${like},last_name.ilike.${like}`)
    .order('first_name')
    .limit(limit + excludeIds.length)
  if (error) throw dbError('search students', error)
  return (data ?? [])
    .filter((s) => !excludeIds.includes(s.id))
    .slice(0, limit)
    .map((s) => ({
      id: s.id,
      name: `${s.first_name}${s.last_name ? ` ${s.last_name[0]}.` : ''}`,
    }))
}

/** The venues of the organization by id, for showing where a tournament is. */
export async function clubInfoMap(organizationId: string) {
  const { data, error } = await getSupabaseService()
    .schema('core')
    .from('clubs')
    .select('id, name, address, city, photo, color')
    .eq('organization_id', organizationId)
  if (error) throw dbError('read the clubs', error)
  return new Map(
    (data ?? []).map((c) => [
      c.id,
      {
        name: c.name,
        address: (c.address as string) ?? '',
        city: (c.city as string) ?? '',
        photo: (c.photo as string) ?? '',
        color: (c.color as string) ?? 'brand',
      },
    ]),
  )
}
