import { getSupabaseService } from '@/lib/supabase/service'
import type { Principal } from '@/lib/services/types'

export type SeasonInfo = { label: string; startsOn: string }

/** The season runs from 1 September to 30 June: the one that contains `today`. */
export function seasonOf(today: string): SeasonInfo {
  const year = Number(today.slice(0, 4))
  const start = Number(today.slice(5, 7)) >= 9 ? year : year - 1
  return { label: `${start}/${String(start + 1).slice(2)}`, startsOn: `${start}-09-01` }
}

export type ProfileStats =
  | {
      role: 'student'
      season: { label: string; classes: number }
      total: { classes: number }
      clubs: { id: string; name: string }[]
      members: { id: string; name: string; seasonClasses: number; totalClasses: number }[]
    }
  | {
      role: 'teacher'
      season: { label: string; classes: number; hours: number }
      total: { classes: number; hours: number }
      clubs: { id: string; name: string }[]
    }

const PAGE = 1000

async function allRows<T>(
  read: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
) {
  const rows: T[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await read(from, from + PAGE - 1)
    if (error) throw error
    rows.push(...(data ?? []))
    if (!data || data.length < PAGE) return rows
  }
}

type SessionRow = { id: string; date: string; duration: number; club_id: string }

/**
 * Counted in the database, so it covers the whole history and not only the months the API keeps in memory.
 * A class counts for a student when it was given (completed) and they were not marked absent; for a teacher, when they
 * gave it (completed).
 */
export async function profileStats(
  principal: Extract<Principal, { role: 'teacher' | 'student' }>,
  today: string,
  studentNames: { id: string; name: string }[] = [],
): Promise<ProfileStats> {
  const db = getSupabaseService()
  const season = seasonOf(today)
  const { data: clubRows, error: clubError } = await db
    .schema('core')
    .from('clubs')
    .select('id, name')
    .eq('organization_id', principal.organizationId)
  if (clubError) throw clubError
  const clubName = new Map((clubRows ?? []).map((c) => [c.id as string, c.name as string]))
  const clubsOf = (ids: Iterable<string>) =>
    [...new Set(ids)]
      .map((id) => ({ id, name: clubName.get(id) ?? '' }))
      .filter((c) => c.name)
      .sort((a, b) => a.name.localeCompare(b.name, 'es'))

  if (principal.role === 'teacher') {
    const rows = await allRows<SessionRow>((from, to) =>
      db
        .schema('classes')
        .from('sessions')
        .select('id, date, duration, club_id')
        .eq('organization_id', principal.organizationId)
        .eq('teacher_id', principal.teacherId)
        .eq('status', 'completed')
        .order('date')
        .order('id')
        .range(from, to),
    )
    const inSeason = rows.filter((r) => r.date >= season.startsOn)
    const hours = (list: SessionRow[]) => list.reduce((sum, r) => sum + r.duration / 60, 0)
    return {
      role: 'teacher',
      season: { label: season.label, classes: inSeason.length, hours: hours(inSeason) },
      total: { classes: rows.length, hours: hours(rows) },
      clubs: clubsOf(rows.map((r) => r.club_id)),
    }
  }

  const { data: members, error: memberError } = await db
    .schema('core')
    .from('students')
    .select('id')
    .eq('organization_id', principal.organizationId)
    .eq('account_id', principal.accountId)
  if (memberError) throw memberError
  const memberIds = (members ?? []).map((m) => m.id as string)
  type Attendance = { student_id: string; attendance: string; session: SessionRow | SessionRow[] | null }
  const rows = memberIds.length
    ? await allRows<Attendance>((from, to) =>
        db
          .schema('classes')
          .from('session_attendees')
          .select('student_id, attendance, session:sessions!inner(id, date, duration, club_id, status)')
          .eq('organization_id', principal.organizationId)
          .in('student_id', memberIds)
          .neq('attendance', 'absent')
          .eq('session.status', 'completed')
          .order('session_id')
          .order('student_id')
          .range(from, to),
      )
    : []
  const flat = rows.flatMap((r) => {
    const session = Array.isArray(r.session) ? r.session[0] : r.session
    return session ? [{ studentId: r.student_id, ...session }] : []
  })
  const countFor = (studentId: string | null, fromDate: string) =>
    flat.filter((r) => (!studentId || r.studentId === studentId) && r.date >= fromDate).length
  // One class shared by two members of the family counts once for the account.
  const distinct = (fromDate: string) => new Set(flat.filter((r) => r.date >= fromDate).map((r) => r.id)).size
  return {
    role: 'student',
    season: { label: season.label, classes: distinct(season.startsOn) },
    total: { classes: distinct('0000-00-00') },
    clubs: clubsOf(flat.map((r) => r.club_id)),
    members: studentNames.map((m) => ({
      id: m.id,
      name: m.name,
      seasonClasses: countFor(m.id, season.startsOn),
      totalClasses: countFor(m.id, '0000-00-00'),
    })),
  }
}
