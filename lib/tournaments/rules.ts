import { addDays } from '@/lib/core/calendar-nav'
import { localTodayInTimeZone, ORG_TIME_ZONE } from '@/lib/core/dates'
import { formatDate } from '@/lib/core/format'
import type { EntryRecord, TournamentEvent, TournamentWithEntries } from '@/lib/tournaments/types'

/** The day before at 20:00: people can sign off until the evening before. */
export function defaultDeadline(date: string) {
  return { deadlineDate: addDays(date, -1), deadlineTime: '20:00' }
}

/** The local date and time (HH:MM) of the venue right now. */
export function nowLocal(now = new Date(), timeZone = ORG_TIME_ZONE) {
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(now)
  return { date: localTodayInTimeZone(timeZone, now), time }
}

type Clock = { date: string; time: string }

/** Whether people can still sign up and sign off by themselves: open, before the deadline and before the event. */
export function registrationOpen(
  event: Pick<TournamentEvent, 'status' | 'date' | 'deadlineDate' | 'deadlineTime'>,
  now: Clock,
) {
  if (event.status !== 'open') return false
  if (now.date > event.date) return false
  if (now.date !== event.deadlineDate) return now.date < event.deadlineDate
  return now.time < event.deadlineTime
}

/** A tournament has ended when its last day is before today. */
export const isPast = (event: Pick<TournamentEvent, 'date' | 'endDate'>, today: string) =>
  (event.endDate ?? event.date) < today

const peopleIn = (entries: readonly EntryRecord[], status: EntryRecord['status']) =>
  entries.filter((e) => e.status === status).reduce((sum, e) => sum + e.players.length, 0)

export function counts(
  event: Pick<TournamentEvent, 'minParticipants' | 'maxParticipants'>,
  entries: readonly EntryRecord[],
) {
  const confirmed = peopleIn(entries, 'confirmed')
  return {
    confirmed,
    waitlist: entries.filter((e) => e.status === 'waitlist').length,
    spotsLeft: Math.max(0, event.maxParticipants - confirmed),
    missingForMinimum: Math.max(0, event.minParticipants - confirmed),
  }
}

/** First come, first served: the order of sign-up, with the id to break a tie. The one order every list uses. */
export const bySignupOrder = (a: EntryRecord, b: EntryRecord) =>
  a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id)

/** A pairs entry with a single player is waiting for a partner. */
export const isSeeking = (event: Pick<TournamentEvent, 'format'>, entry: EntryRecord) =>
  event.format === 'pairs' && entry.players.length === 1

/** The position in the waiting list (1 is next), or null when the entry is confirmed. */
export function waitlistPosition(entries: readonly EntryRecord[], entryId: string) {
  const waiting = entries.filter((e) => e.status === 'waitlist').sort(bySignupOrder)
  const index = waiting.findIndex((e) => e.id === entryId)
  return index === -1 ? null : index + 1
}

/** One word for where a tournament is in its life, shared by the list and the detail. */
export function tournamentState(event: TournamentWithEntries, now: Clock) {
  if (event.status === 'cancelled') return { label: 'Cancelado', tone: 'danger' as const }
  if (isPast(event, now.date)) return { label: 'Finalizado', tone: 'neutral' as const }
  if (!registrationOpen(event, now)) return { label: 'Inscripción cerrada', tone: 'info' as const }
  return { label: 'Inscripción abierta', tone: 'brand' as const }
}

export const dateRange = (event: Pick<TournamentEvent, 'date' | 'endDate'>) =>
  event.endDate ? `${formatDate(event.date)} – ${formatDate(event.endDate)}` : formatDate(event.date)

/** The sign-ups an entry that is looking for a partner can be paired with: the same list (confirmed or waiting), also looking. */
export const pairCandidates = (event: TournamentWithEntries, entry: EntryRecord) =>
  event.entries.filter(
    (other) => other.id !== entry.id && other.status === entry.status && isSeeking(event, other),
  )

/** What the admin is told when the tournament has fewer people than its minimum. */
export function missingText(
  event: Pick<TournamentEvent, 'minParticipants'>,
  missing: number,
  registrationIsOpen: boolean,
) {
  const people = `${missing} ${missing === 1 ? 'persona' : 'personas'}`
  return registrationIsOpen
    ? `Faltan ${people} para llegar al mínimo (${event.minParticipants}).`
    : `La inscripción ha terminado y faltan ${people} para el mínimo (${event.minParticipants}). Decide si lo cancelas o completas la lista.`
}
