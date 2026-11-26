import { dbError } from '@/lib/core/db-error'
import { getSupabaseService } from '@/lib/supabase/service'
import type { TournamentInput } from '@/lib/tournaments/schema'
import type {
  EntryRecord,
  EntryStatus,
  PlayerRecord,
  TournamentEvent,
  TournamentKind,
  TournamentStatus,
  TournamentWithEntries,
} from '@/lib/tournaments/types'

export type Who = { organizationId: string; userId: string; email: string }

export type Failure = {
  ok: false
  /** Stable, for programs. */
  code:
    | 'not_found'
    | 'club_not_found'
    | 'student_not_found'
    | 'cancelled'
    | 'already_enrolled'
    | 'invalid'
    | 'cannot_pair'
    | 'has_entries'
    | 'failed'
  /** In Spanish, for people. */
  message: string
}
export type Result<T> = { ok: true; data: T } | Failure

const fail = (code: Failure['code'], message: string): Failure => ({ ok: false, code, message })

const db = () => getSupabaseService().schema('tournaments')

type EventRow = {
  id: string
  club_id: string
  kind: TournamentKind
  format: TournamentEvent['format']
  title: string
  description: string
  date: string
  start_time: string
  end_date: string | null
  deadline_date: string
  deadline_time: string
  price_cents: number
  min_participants: number
  max_participants: number
  poster_url: string
  status: TournamentStatus
  cancel_reason: string | null
}

const toEvent = (row: EventRow): TournamentEvent => ({
  id: row.id,
  clubId: row.club_id,
  kind: row.kind,
  format: row.format,
  title: row.title,
  rules: row.description,
  date: row.date,
  startTime: row.start_time.slice(0, 5),
  endDate: row.end_date,
  deadlineDate: row.deadline_date,
  deadlineTime: row.deadline_time.slice(0, 5),
  priceCents: row.price_cents,
  minParticipants: row.min_participants,
  maxParticipants: row.max_participants,
  poster: row.poster_url,
  status: row.status,
  cancelReason: row.cancel_reason,
})

const toRow = (organizationId: string, input: TournamentInput) => ({
  organization_id: organizationId,
  club_id: input.clubId,
  kind: input.kind,
  format: input.format,
  title: input.title,
  description: input.rules,
  date: input.date,
  start_time: input.startTime,
  end_date: input.endDate,
  deadline_date: input.deadlineDate,
  deadline_time: input.deadlineTime,
  price_cents: input.priceCents,
  min_participants: input.minParticipants,
  max_participants: input.maxParticipants,
  poster_url: input.poster,
})

export { inputOf } from '@/lib/tournaments/input'

const chunks = <T>(items: readonly T[], size: number) =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, i * size + size))

type PlayerRow = {
  id: string
  slot: 1 | 2
  student_id: string | null
  guest_name: string | null
  guest_phone: string | null
}
type EntryRow = {
  id: string
  event_id: string
  status: EntryStatus
  created_at: string
  players: PlayerRow[] | null
}

/** Entries with their players and the names of the students, for a set of events. */
async function loadEntries(organizationId: string, eventIds: readonly string[]) {
  const byEvent = new Map<string, EntryRecord[]>()
  if (eventIds.length === 0) return byEvent
  const rows: EntryRow[] = []
  for (const ids of chunks(eventIds, 100)) {
    const { data, error } = await db()
      .from('entries')
      .select('id, event_id, status, created_at, players(id, slot, student_id, guest_name, guest_phone)')
      .eq('organization_id', organizationId)
      .in('event_id', ids)
      .order('created_at')
      .order('id')
    if (error) throw dbError('read the entries of the tournaments', error)
    rows.push(...(data as unknown as EntryRow[]))
  }

  const studentIds = [...new Set(rows.flatMap((r) => (r.players ?? []).flatMap((p) => p.student_id ?? [])))]
  const students = new Map<string, { name: string; firstName: string; accountId: string; phone: string }>()
  for (const ids of chunks(studentIds, 200)) {
    const { data, error } = await getSupabaseService()
      .schema('core')
      .from('students')
      .select('id, first_name, last_name, account_id, phone, guardian_phone')
      .eq('organization_id', organizationId)
      .in('id', ids)
    if (error) throw dbError('read the students of the entries', error)
    for (const s of data ?? []) {
      students.set(s.id, {
        name: `${s.first_name} ${s.last_name}`.trim(),
        firstName: s.first_name,
        accountId: s.account_id,
        phone: ((s.phone || s.guardian_phone) as string) ?? '',
      })
    }
  }

  for (const row of rows) {
    const players: PlayerRecord[] = (row.players ?? [])
      .sort((a, b) => a.slot - b.slot)
      .map((p) => {
        const student = p.student_id ? students.get(p.student_id) : undefined
        const name = student?.name ?? p.guest_name ?? ''
        return {
          id: p.id,
          slot: p.slot,
          studentId: p.student_id,
          name,
          firstName: student?.firstName ?? name.trim().split(/\s+/)[0] ?? '',
          accountId: student?.accountId ?? null,
          phone: student?.phone ?? p.guest_phone ?? '',
          guest: !p.student_id,
        }
      })
    const entry: EntryRecord = { id: row.id, status: row.status, createdAt: row.created_at, players }
    byEvent.set(row.event_id, [...(byEvent.get(row.event_id) ?? []), entry])
  }
  return byEvent
}

export type ListFilter = {
  clubId?: string
  status?: TournamentStatus
  kind?: TournamentKind
  endsFrom?: string
}

export async function listTournaments(
  organizationId: string,
  filter: ListFilter = {},
): Promise<TournamentWithEntries[]> {
  let query = db().from('events').select('*').eq('organization_id', organizationId)
  if (filter.clubId) query = query.eq('club_id', filter.clubId)
  if (filter.status) query = query.eq('status', filter.status)
  if (filter.kind) query = query.eq('kind', filter.kind)
  if (filter.endsFrom)
    query = query.or(`end_date.gte.${filter.endsFrom},and(end_date.is.null,date.gte.${filter.endsFrom})`)
  const { data, error } = await query.order('date').order('start_time').order('id')
  if (error) throw dbError('list tournaments', error)
  const events = (data as EventRow[]).map(toEvent)
  const entries = await loadEntries(
    organizationId,
    events.map((e) => e.id),
  )
  return events.map((event) => ({ ...event, entries: entries.get(event.id) ?? [] }))
}

export async function getTournament(
  organizationId: string,
  id: string,
): Promise<TournamentWithEntries | null> {
  const { data, error } = await db()
    .from('events')
    .select('*')
    .eq('organization_id', organizationId)
    .eq('id', id)
    .maybeSingle()
  if (error) throw dbError('read a tournament', error)
  if (!data) return null
  const event = toEvent(data as EventRow)
  const entries = await loadEntries(organizationId, [id])
  return { ...event, entries: entries.get(id) ?? [] }
}

/** The audit trail must not undo a change that was already saved: a failure is logged, not shown to the user. */
async function audit(who: Who, op: string, table: string, id: string) {
  const { error } = await getSupabaseService()
    .schema('core')
    .from('audit_log')
    .insert({
      organization_id: who.organizationId,
      user_id: who.userId,
      user_email: who.email,
      op,
      table_name: table,
      row_count: 1,
      row_ids: [id],
    })
  if (error)
    console.error('tournament audit failed', { op, table, id, code: error.code, message: error.message })
}

/** Moves the waiting list up after the places or the status changed. A failure is reported: the list would be stale. */
async function reconcile(organizationId: string, eventId: string): Promise<Failure | null> {
  const { error } = await db().rpc('reconcile', { p_org: organizationId, p_event: eventId })
  if (!error) return null
  console.error('tournament reconcile failed', { eventId, code: error.code, message: error.message })
  return fail('failed', 'Se guardó, pero no se pudo actualizar la lista de espera. Inténtalo de nuevo.')
}

async function clubExists(organizationId: string, clubId: string) {
  const { data, error } = await getSupabaseService()
    .schema('core')
    .from('clubs')
    .select('id')
    .eq('organization_id', organizationId)
    .eq('id', clubId)
    .maybeSingle()
  // A database failure is not "the club does not exist".
  if (error) throw dbError('check the club of a tournament', error)
  return Boolean(data)
}

export async function createTournament(
  who: Who,
  input: TournamentInput,
): Promise<Result<TournamentWithEntries>> {
  if (!(await clubExists(who.organizationId, input.clubId)))
    return fail('club_not_found', 'La sede no existe.')
  const { data, error } = await db()
    .from('events')
    .insert({ ...toRow(who.organizationId, input), created_by: who.userId })
    .select('*')
    .single()
  if (error) {
    console.error('create tournament failed', { code: error.code, message: error.message })
    return fail(error.code === '23514' ? 'invalid' : 'failed', 'No se pudo crear el torneo.')
  }
  await audit(who, 'insert', 'tournaments.events', data.id)
  return { ok: true, data: { ...toEvent(data as EventRow), entries: [] } }
}

/** Saves the new data of a tournament (already merged and validated). A bigger maximum lets the waiting list move up. */
export async function updateTournament(
  who: Who,
  id: string,
  input: TournamentInput,
): Promise<Result<TournamentWithEntries>> {
  if (!(await clubExists(who.organizationId, input.clubId)))
    return fail('club_not_found', 'La sede no existe.')
  const { data, error } = await db()
    .from('events')
    .update(toRow(who.organizationId, input))
    .eq('organization_id', who.organizationId)
    .eq('id', id)
    .select('id')
    .maybeSingle()
  if (error) {
    console.error('update tournament failed', { code: error.code, message: error.message })
    return fail(error.code === '23514' ? 'invalid' : 'failed', 'No se pudo guardar el torneo.')
  }
  if (!data) return fail('not_found', 'No encontramos el torneo.')
  const stale = await reconcile(who.organizationId, id)
  await audit(who, 'upsert', 'tournaments.events', id)
  if (stale) return stale
  const fresh = await getTournament(who.organizationId, id)
  return fresh ? { ok: true, data: fresh } : fail('not_found', 'No encontramos el torneo.')
}

export async function setTournamentStatus(
  who: Who,
  id: string,
  status: TournamentStatus,
  reason?: string,
): Promise<Result<TournamentWithEntries>> {
  const { data, error } = await db()
    .from('events')
    .update({ status, cancel_reason: status === 'cancelled' ? reason?.trim() || null : null })
    .eq('organization_id', who.organizationId)
    .eq('id', id)
    .select('id')
    .maybeSingle()
  if (error) {
    console.error('set tournament status failed', { id, code: error.code, message: error.message })
    return fail('failed', 'No se pudo cambiar el estado del torneo.')
  }
  if (!data) return fail('not_found', 'No encontramos el torneo.')
  const stale = status === 'open' ? await reconcile(who.organizationId, id) : null
  await audit(who, 'upsert', 'tournaments.events', id)
  if (stale) return stale
  const fresh = await getTournament(who.organizationId, id)
  return fresh ? { ok: true, data: fresh } : fail('not_found', 'No encontramos el torneo.')
}

export async function deleteTournament(who: Who, id: string): Promise<Result<null>> {
  const current = await getTournament(who.organizationId, id)
  if (!current) return fail('not_found', 'No encontramos el torneo.')
  if (current.entries.length > 0)
    return fail('has_entries', 'Tiene inscritos: cancélalo en lugar de eliminarlo.')
  const { error } = await db().from('events').delete().eq('organization_id', who.organizationId).eq('id', id)
  if (error) {
    console.error('delete tournament failed', { id, code: error.code, message: error.message })
    return fail('failed', 'No se pudo eliminar el torneo.')
  }
  await audit(who, 'delete', 'tournaments.events', id)
  return { ok: true, data: null }
}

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
