import type { AttendanceStatus } from '@/lib/core/types'
import type { Course, Group, Session } from '@/lib/data/types'

export type TimeSlot = { date: string; start: string; duration: number }

const toMinutes = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

export function slotsOverlap(a: TimeSlot, b: TimeSlot) {
  if (a.date !== b.date) return false
  const aStart = toMinutes(a.start)
  const bStart = toMinutes(b.start)
  return aStart < bStart + b.duration && bStart < aStart + a.duration
}

/** What the teacher marked for a student of a class. Nobody is present until somebody says so, finished class or not. */
export function attendanceOf(session: Pick<Session, 'attendance'>, studentId: string): AttendanceStatus {
  return session.attendance?.[studentId] ?? 'unmarked'
}

/** The name of a class: private, the course, the group, or a free class that belongs to none. */
export function sessionTitle(
  session: Pick<Session, 'kind' | 'courseId' | 'groupId'>,
  names: { groups: readonly Pick<Group, 'id' | 'name'>[]; courses: readonly Pick<Course, 'id' | 'name'>[] },
) {
  if (session.kind === 'private') return 'Clase particular'
  if (session.courseId) return names.courses.find((c) => c.id === session.courseId)?.name ?? 'Curso'
  if (session.groupId) return names.groups.find((g) => g.id === session.groupId)?.name ?? 'Grupo'
  return 'Clase libre'
}
