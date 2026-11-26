import { expandClosedDays } from '@/lib/classes/closures'
import { planRegeneration, type GeneratedSlot } from '@/lib/classes/group-sessions'
import { newId } from '@/lib/data/mutations/shared'
import type { AppData, Group, Session } from '@/lib/data/types'

function newSession(group: Group, slot: GeneratedSlot): Session {
  return {
    id: newId(),
    groupId: group.id,
    clubId: group.clubId,
    teacherId: group.teacherId,
    date: slot.date,
    start: slot.start,
    duration: slot.duration,
    category: group.category,
    level: group.level,
    status: 'pending',
    studentIds: membersOn(group, slot.date),
  }
}

/** Students of the group on a given day: those who had not joined yet are left out. */
export function membersOn(group: Pick<Group, 'studentIds' | 'memberSince'>, date: string) {
  return group.studentIds.filter((id) => !group.memberSince?.[id] || group.memberSince[id] <= date)
}

/** All the classes of a new group, from its start date until the end of the season. */
export function buildSessions(current: AppData, group: Group): Session[] {
  const plan = planRegeneration(
    [],
    group.id,
    group,
    { from: group.startsOn, to: current.seasonEnd },
    expandClosedDays(current.closures, group.clubId),
  )
  return plan.add.map((slot) => newSession(group, slot))
}

/** A class that stays keeps its attendance, its guests and a substitute teacher, but follows the group's time, teacher and students. */
function syncSession(session: Session, group: Group, before?: Group): Session {
  const substituted = before !== undefined && session.teacherId !== before.teacherId
  const guests = Object.keys(session.guests ?? {})
  const members = membersOn(group, session.date)
  const studentIds = [...members, ...guests.filter((id) => !members.includes(id))]
  return {
    ...session,
    clubId: group.clubId,
    teacherId: substituted ? session.teacherId : group.teacherId,
    start: group.start,
    duration: group.duration,
    category: group.category,
    level: group.level,
    studentIds,
    attendance: session.attendance
      ? Object.fromEntries(Object.entries(session.attendance).filter(([id]) => studentIds.includes(id)))
      : undefined,
  }
}

/**
 * Pending classes from `from` on are updated to the group's schedule: they keep their attendance and guests,
 * dates that no longer fit are removed and missing dates are added. Everything else stays untouched.
 */
export function replaceFutureSessions(current: AppData, group: Group, from: string): Session[] {
  const plan = planRegeneration(
    current.sessions,
    group.id,
    group,
    { from, to: current.seasonEnd },
    expandClosedDays(current.closures, group.clubId),
  )
  const before = current.groups.find((g) => g.id === group.id)
  const sessions = current.sessions
    .filter((s) => !plan.remove.includes(s.id))
    .map((s) => (plan.keep.includes(s.id) ? syncSession(s, group, before) : s))
  return [...sessions, ...plan.add.map((slot) => newSession(group, slot))]
}
