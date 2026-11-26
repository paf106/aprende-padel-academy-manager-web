import type { AppData } from '@/lib/data/types'

type Usage<K extends keyof AppData> = Pick<AppData, K>

/** What a student is tied to: their groups and whatever has been charged to them. */
export function studentUsage(
  state: Usage<'groups' | 'students' | 'extraCharges' | 'payments'>,
  studentId: string,
) {
  const student = state.students.find((s) => s.id === studentId)
  const alone = student
    ? state.students.every((s) => s.id === studentId || s.accountId !== student.accountId)
    : true
  // Payments belong to the account: they only tie the student when nobody else shares it.
  const accountPayments =
    student && alone ? state.payments.filter((p) => p.accountId === student.accountId).length : 0
  return {
    groups: state.groups.filter((g) => g.studentIds.includes(studentId)).length,
    charges: state.extraCharges.filter((c) => c.studentId === studentId).length + accountPayments,
  }
}

/** What a teacher is tied to: groups, classes (past and future) and settlements. */
export function teacherUsage(state: Usage<'groups' | 'sessions' | 'teacherSettlements'>, teacherId: string) {
  return {
    groups: state.groups.filter((g) => g.teacherId === teacherId).length,
    sessions: state.sessions.filter((s) => s.teacherId === teacherId).length,
    settlements: state.teacherSettlements.filter((r) => r.teacherId === teacherId).length,
  }
}

export function clubUsage(state: Usage<'groups' | 'students' | 'teachers'>, clubId: string) {
  return {
    groups: state.groups.filter((g) => g.clubId === clubId).length,
    students: state.students.filter((s) => s.clubId === clubId).length,
    teachers: state.teachers.filter((t) => t.clubIds.includes(clubId)).length,
  }
}

export function groupUsage(state: Usage<'sessions'>, groupId: string) {
  return {
    completedSessions: state.sessions.filter((s) => s.groupId === groupId && s.status === 'completed').length,
  }
}

/** Returns the reasons (in Spanish, shown to the user) why an entity cannot be deleted. Empty means it can. */
export function studentDeletionBlockers(usage: { groups: number; charges: number }) {
  const blockers: string[] = []
  if (usage.groups > 0)
    blockers.push(`Pertenece a ${usage.groups} ${usage.groups === 1 ? 'grupo' : 'grupos'}`)
  if (usage.charges > 0) blockers.push('Tiene cobros registrados')
  return blockers
}

export function teacherDeletionBlockers(usage: { groups: number; sessions: number; settlements: number }) {
  const blockers: string[] = []
  if (usage.groups > 0) blockers.push(`Imparte ${usage.groups} ${usage.groups === 1 ? 'grupo' : 'grupos'}`)
  if (usage.sessions > 0) blockers.push('Tiene clases asignadas')
  if (usage.settlements > 0) blockers.push('Tiene liquidaciones')
  return blockers
}

export function clubDeletionBlockers(usage: { groups: number; students: number; teachers: number }) {
  const blockers: string[] = []
  if (usage.groups > 0) blockers.push(`Tiene ${usage.groups} ${usage.groups === 1 ? 'grupo' : 'grupos'}`)
  if (usage.students > 0)
    blockers.push(`Es la sede habitual de ${usage.students} ${usage.students === 1 ? 'alumno' : 'alumnos'}`)
  if (usage.teachers > 0)
    blockers.push(
      `Tiene ${usage.teachers} ${usage.teachers === 1 ? 'profesor asignado' : 'profesores asignados'}`,
    )
  return blockers
}

export function groupDeletionBlockers(usage: { completedSessions: number }) {
  return usage.completedSessions > 0
    ? [
        `Tiene ${usage.completedSessions} ${usage.completedSessions === 1 ? 'clase terminada' : 'clases terminadas'}`,
      ]
    : []
}
