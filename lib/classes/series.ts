import { addDays } from '@/lib/core/calendar-nav'
import type { Session } from '@/lib/data/types'

/** Weekly dates from `from` until `to`, inclusive. The first date is always kept; later closed days are skipped. */
export function weeklyDates(from: string, to: string, closedDays: readonly string[] = []) {
  const dates = [from]
  for (let date = addDays(from, 7); date <= to; date = addDays(date, 7)) {
    if (!closedDays.includes(date)) dates.push(date)
  }
  return dates
}

/** This class alone, or this one and the following ones of its weekly series. */
export function sessionsInScope(
  sessions: readonly Session[],
  session: Session,
  scope: 'one' | 'following',
): Session[] {
  if (scope === 'one' || !session.seriesId) return [session]
  return sessions.filter((s) => s.seriesId === session.seriesId && s.date >= session.date)
}
