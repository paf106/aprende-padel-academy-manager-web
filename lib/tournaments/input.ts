import type { TournamentInput } from '@/lib/tournaments/schema'
import type { TournamentEvent } from '@/lib/tournaments/types'

/** The form data of a stored tournament (pure, so the browser can use it too). */
export const inputOf = (event: TournamentEvent): TournamentInput => ({
  clubId: event.clubId,
  kind: event.kind,
  format: event.format,
  title: event.title,
  rules: event.rules,
  date: event.date,
  startTime: event.startTime,
  endDate: event.endDate,
  deadlineDate: event.deadlineDate,
  deadlineTime: event.deadlineTime,
  priceCents: event.priceCents,
  minParticipants: event.minParticipants,
  maxParticipants: event.maxParticipants,
  poster: event.poster,
})
