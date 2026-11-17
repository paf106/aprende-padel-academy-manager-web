import { counts, registrationOpen, waitlistPosition } from '@/lib/tournaments/rules'
import type { EntryRecord, TournamentWithEntries } from '@/lib/tournaments/types'

export type ClubInfo = { name: string; address: string; city: string; photo: string; color: string }
type Clock = { date: string; time: string }

/** The sign-ups of the person asking (or of the family of a student login). */
export type MyEntry = {
  entryId: string
  playerId: string
  studentId: string
  status: EntryRecord['status']
  waitlistPosition: number | null
  /** The first name of the partner, when there is one. */
  partner: string | null
  seeking: boolean
}

/** What every role sees of a tournament; `mine` is only filled for students. */
export function tournamentView(
  event: TournamentWithEntries,
  club: ClubInfo | undefined,
  now: Clock,
  memberIds: ReadonlySet<string> = new Set(),
) {
  const c = counts(event, event.entries)
  const mine: MyEntry[] = event.entries.flatMap((entry) =>
    entry.players
      .filter((p) => p.studentId && memberIds.has(p.studentId))
      .map((p) => {
        const other = entry.players.find((o) => o.id !== p.id)
        return {
          entryId: entry.id,
          playerId: p.id,
          studentId: p.studentId as string,
          status: entry.status,
          waitlistPosition: waitlistPosition(event.entries, entry.id),
          partner: other?.firstName ?? null,
          seeking: event.format === 'pairs' && entry.players.length === 1,
        }
      }),
  )
  return {
    id: event.id,
    title: event.title,
    kind: event.kind,
    format: event.format,
    clubId: event.clubId,
    club: club ?? { name: '', address: '', city: '', photo: '', color: 'brand' },
    date: event.date,
    startTime: event.startTime,
    endDate: event.endDate,
    deadlineDate: event.deadlineDate,
    deadlineTime: event.deadlineTime,
    registrationOpen: registrationOpen(event, now),
    priceCents: event.priceCents,
    currency: 'EUR' as const,
    minParticipants: event.minParticipants,
    maxParticipants: event.maxParticipants,
    confirmedCount: c.confirmed,
    waitlistCount: c.waitlist,
    spotsLeft: c.spotsLeft,
    missingForMinimum: c.missingForMinimum,
    poster: event.poster,
    rules: event.rules,
    status: event.status,
    cancelReason: event.cancelReason,
    mine,
  }
}

const order = (entries: readonly EntryRecord[]) =>
  [...entries].sort(
    (a, b) =>
      Number(a.status === 'waitlist') - Number(b.status === 'waitlist') ||
      a.createdAt.localeCompare(b.createdAt) ||
      a.id.localeCompare(b.id),
  )

/** The list students see: first names only, and the ids only of their own players. */
export function publicEntries(event: TournamentWithEntries, memberIds: ReadonlySet<string>) {
  return order(event.entries).map((entry) => ({
    id: entry.id,
    status: entry.status,
    waitlistPosition: waitlistPosition(event.entries, entry.id),
    seeking: event.format === 'pairs' && entry.players.length === 1,
    players: entry.players.map((p) => ({
      firstName: p.firstName,
      mine: Boolean(p.studentId && memberIds.has(p.studentId)),
      ...(p.studentId && memberIds.has(p.studentId) ? { id: p.id } : {}),
    })),
  }))
}

/** The list the admin sees: full names, phones and who is a guest. */
export function adminEntries(event: TournamentWithEntries) {
  return order(event.entries).map((entry) => ({
    id: entry.id,
    status: entry.status,
    waitlistPosition: waitlistPosition(event.entries, entry.id),
    seeking: event.format === 'pairs' && entry.players.length === 1,
    createdAt: entry.createdAt,
    players: entry.players.map((p) => ({
      id: p.id,
      studentId: p.studentId,
      name: p.name,
      phone: p.phone,
      guest: p.guest,
    })),
  }))
}
