import { expandClosedDays } from '@/lib/classes/closures'
import { weeklyDates } from '@/lib/classes/series'
import { creditApplies } from '@/lib/data/billing'
import { dropInCharge, privateCharges } from '@/lib/data/mutations/charges'
import { replaceFutureSessions } from '@/lib/data/mutations/group-calendar'
import { newId } from '@/lib/data/mutations/shared'
import type { AppData, Group, Session } from '@/lib/data/types'

/** Classes: adding and removing them and their students, finishing, cancelling and reopening. */
export const sessionMutations = {
  addSession(state: AppData, session: Session): AppData {
    return {
      ...state,
      sessions: [...state.sessions, session],
      extraCharges: [...state.extraCharges, ...privateCharges(state, session)],
    }
  },
  /** Adds a student to a class they do not belong to as a paid single class. */
  addGuestToSession(state: AppData, sessionId: string, studentId: string): AppData {
    const session = state.sessions.find((s) => s.id === sessionId)
    const student = state.students.find((s) => s.id === studentId)
    if (!session || !student || session.studentIds.includes(studentId)) return state
    const charge = dropInCharge(state, session, student)
    return {
      ...state,
      sessions: state.sessions.map((s) =>
        s.id === sessionId
          ? {
              ...s,
              studentIds: [...s.studentIds, studentId],
              guests: { ...s.guests, [studentId]: 'drop_in' as const },
              attendance: { ...s.attendance, [studentId]: 'unmarked' },
            }
          : s,
      ),
      extraCharges: [...state.extraCharges, charge],
    }
  },
  /**
   * Takes a student out of a class, or out of this class and the following ones: of the weekly series, or of the
   * group when the class comes from it. Their charges for the class go too, and a private class is priced again.
   */
  removeStudentFromSession(
    state: AppData,
    sessionId: string,
    studentId: string,
    scope: 'one' | 'following',
  ): AppData {
    const session = state.sessions.find((s) => s.id === sessionId)
    if (!session?.studentIds.includes(studentId)) return state
    if (session.kind === 'private' && session.studentIds.length <= 1) return state
    const following = scope === 'following' ? followingScope(state.groups, session, studentId) : null
    let next = withoutStudent(state, [sessionId], studentId)
    if (following === 'series') {
      const later = state.sessions
        .filter(
          (s) => s.seriesId === session.seriesId && s.date > session.date && s.studentIds.includes(studentId),
        )
        .map((s) => s.id)
      next = withoutStudent(next, later, studentId)
    } else if (following === 'group') {
      const group = state.groups.find((g) => g.id === session.groupId)
      if (!group) return next
      const { [studentId]: _left, ...memberSince } = group.memberSince ?? {}
      const updated: Group = {
        ...group,
        studentIds: group.studentIds.filter((id) => id !== studentId),
        memberSince,
      }
      next = {
        ...next,
        groups: next.groups.map((g) => (g.id === group.id ? updated : g)),
        sessions: replaceFutureSessions(next, updated, session.date),
      }
    }
    return next
  },
  updateSession(state: AppData, id: string, patch: Partial<Session>): AppData {
    return { ...state, sessions: state.sessions.map((s) => (s.id === id ? { ...s, ...patch } : s)) }
  },
  /** Creates a class by hand and, when `repeat` is set, the same class every week until the end of the season. */
  addSessionSeries(state: AppData, session: Session, repeat: boolean): AppData {
    const dates = repeat
      ? weeklyDates(session.date, state.seasonEnd, expandClosedDays(state.closures, session.clubId))
      : [session.date]
    const seriesId = repeat && dates.length > 1 ? newId() : undefined
    const created = dates.map((date, index) => ({
      ...session,
      id: index === 0 ? session.id : newId(),
      date,
      seriesId,
    }))
    return {
      ...state,
      sessions: [...state.sessions, ...created],
      extraCharges: [...state.extraCharges, ...created.flatMap((s) => privateCharges(state, s))],
    }
  },
  /** Removes a class with its charges, or this class and the following ones of its weekly series. */
  deleteSession(state: AppData, id: string, scope: 'one' | 'following' = 'one'): AppData {
    const session = state.sessions.find((s) => s.id === id)
    if (!session) return state
    const removed = new Set(
      state.sessions
        .filter(
          (s) =>
            s.id === id ||
            (scope === 'following' &&
              session.seriesId &&
              s.seriesId === session.seriesId &&
              s.date >= session.date),
        )
        .map((s) => s.id),
    )
    return {
      ...state,
      sessions: state.sessions.filter((s) => !removed.has(s.id)),
      extraCharges: state.extraCharges.filter((c) => !c.sessionId || !removed.has(c.sessionId)),
    }
  },
  /** A cancelled or finished class goes back to pending; the charges removed when it was cancelled come back. */
  resetSession(state: AppData, id: string): AppData {
    const session = state.sessions.find((s) => s.id === id)
    if (!session || session.status === 'pending') return state
    const reset: Session = {
      ...session,
      status: 'pending',
      cancelReason: undefined,
      creditedStudentIds: undefined,
    }
    const charged = (studentId?: string) =>
      state.extraCharges.some((c) => c.sessionId === id && (!studentId || c.studentId === studentId))
    const guests = Object.keys(session.guests ?? {})
      .filter((studentId) => !charged(studentId))
      .flatMap((studentId) => {
        const student = state.students.find((s) => s.id === studentId)
        return student ? [dropInCharge(state, session, student)] : []
      })
    const privateAgain = session.kind === 'private' && !charged() ? privateCharges(state, reset) : []
    return {
      ...state,
      sessions: state.sessions.map((s) => (s.id === id ? reset : s)),
      extraCharges: [...state.extraCharges, ...guests, ...privateAgain],
    }
  },
  /**
   * Cancelled classes follow the policy of their reason, as the monthly fee does: the extra charge of a student the
   * cancellation credits disappears, the others stay (nobody came, or only one student could).
   */
  cancelSessions(
    state: AppData,
    ids: readonly string[],
    reason: string,
    creditedStudentIds?: string[],
  ): AppData {
    const sessions = state.sessions.map((s) =>
      ids.includes(s.id)
        ? { ...s, status: 'cancelled' as const, cancelReason: reason, creditedStudentIds }
        : s,
    )
    const after = { ...state, sessions }
    const cancelled = new Map(sessions.filter((s) => ids.includes(s.id)).map((s) => [s.id, s]))
    return {
      ...after,
      extraCharges: state.extraCharges.filter((c) => {
        const session = c.sessionId ? cancelled.get(c.sessionId) : undefined
        return !session || !creditApplies(after, session, c.studentId)
      }),
    }
  },
}

/** Whether "this and the following" means the weekly series or the group of the class, or is not available. */
export function followingScope(
  groups: readonly Group[],
  session: Pick<Session, 'seriesId' | 'groupId' | 'guests' | 'courseId' | 'kind'>,
  studentId: string,
): 'series' | 'group' | null {
  if (session.seriesId) return 'series'
  const group = groups.find((g) => g.id === session.groupId)
  const member = Boolean(group?.studentIds.includes(studentId)) && !session.guests?.[studentId]
  return group && member && !session.courseId && session.kind !== 'private' ? 'group' : null
}

/** Removes the student from those classes with their attendance and charges; a private class is priced again. */
function withoutStudent(state: AppData, sessionIds: readonly string[], studentId: string): AppData {
  const touched = new Set(sessionIds)
  const sessions = state.sessions.map((s) => {
    if (!touched.has(s.id) || !s.studentIds.includes(studentId)) return s
    const { [studentId]: _attendance, ...attendance } = s.attendance ?? {}
    const { [studentId]: _guest, ...guests } = s.guests ?? {}
    return {
      ...s,
      studentIds: s.studentIds.filter((id) => id !== studentId),
      attendance,
      guests: Object.keys(guests).length > 0 ? guests : undefined,
      creditedStudentIds: s.creditedStudentIds?.filter((id) => id !== studentId),
    }
  })
  const base = { ...state, sessions }
  const privateAgain = sessions.filter((s) => touched.has(s.id) && s.kind === 'private')
  const privateIds = new Set(privateAgain.map((s) => s.id))
  return {
    ...base,
    extraCharges: [
      ...state.extraCharges.filter(
        (c) =>
          !c.sessionId ||
          !touched.has(c.sessionId) ||
          (c.studentId !== studentId && !privateIds.has(c.sessionId)),
      ),
      ...privateAgain.flatMap((s) => privateCharges(base, s)),
    ],
  }
}
