import type { ClubInput } from '@/lib/classes/club-schema'
import type { StudentInput } from '@/lib/classes/student-schema'
import type { TeacherInput } from '@/lib/classes/teacher-schema'
import { newId } from '@/lib/data/mutations/shared'
import { fullName, type Account, type AppData, type Club, type Student, type Teacher } from '@/lib/data/types'

/** Students, teachers and clubs. */
export const peopleMutations = {
  createStudent(state: AppData, input: StudentInput): AppData {
    const accountId = input.accountId || newId()
    const student: Student = { ...input, id: newId(), accountId, active: true, needsReview: false }
    return withIndividualNames({
      ...state,
      students: [...state.students, student],
      accounts: withAccount(state.accounts, accountId, input),
    })
  },
  /** Creates many students at once (CSV import), each with an individual account; flagged ones need review. */
  importStudents(
    state: AppData,
    items: ReadonlyArray<{ input: StudentInput; needsReview: boolean }>,
  ): AppData {
    const before = state.students.length
    const next = items.reduce((current, item) => peopleMutations.createStudent(current, item.input), state)
    const flagged = new Set(
      next.students
        .slice(before)
        .filter((_, index) => items[index].needsReview)
        .map((s) => s.id),
    )
    if (flagged.size === 0) return next
    return {
      ...next,
      students: next.students.map((s) => (flagged.has(s.id) ? { ...s, needsReview: true } : s)),
    }
  },
  updateStudent(state: AppData, id: string, input: StudentInput): AppData {
    const previous = state.students.find((s) => s.id === id)
    if (!previous) return state
    const accountId = input.accountId || newId()
    const students = state.students.map((s) =>
      s.id === id ? { ...s, ...input, accountId, needsReview: false } : s,
    )
    const next = { ...state, students, accounts: withAccount(state.accounts, accountId, input) }
    return withIndividualNames(
      previous.accountId === accountId ? next : dropAccountIfUnused(next, previous.accountId),
    )
  },
  /** Only shared accounts (couple, family) have a name of their own; an individual one is named after its student. */
  renameAccount(state: AppData, id: string, name: string): AppData {
    const trimmed = name.trim()
    if (!trimmed || state.students.filter((s) => s.accountId === id).length <= 1) return state
    return { ...state, accounts: state.accounts.map((a) => (a.id === id ? { ...a, name: trimmed } : a)) }
  },
  setStudentActive(state: AppData, id: string, active: boolean): AppData {
    return { ...state, students: state.students.map((s) => (s.id === id ? { ...s, active } : s)) }
  },
  deleteStudent(state: AppData, id: string): AppData {
    return withIndividualNames({ ...state, students: state.students.filter((s) => s.id !== id) })
  },

  createTeacher(state: AppData, input: TeacherInput): AppData {
    const teacher: Teacher = { ...input, id: newId(), active: true }
    return { ...state, teachers: [...state.teachers, teacher] }
  },
  updateTeacher(state: AppData, id: string, input: TeacherInput): AppData {
    return { ...state, teachers: state.teachers.map((t) => (t.id === id ? { ...t, ...input } : t)) }
  },
  setTeacherActive(state: AppData, id: string, active: boolean): AppData {
    return { ...state, teachers: state.teachers.map((t) => (t.id === id ? { ...t, active } : t)) }
  },
  deleteTeacher(state: AppData, id: string): AppData {
    return { ...state, teachers: state.teachers.filter((t) => t.id !== id) }
  },

  createClub(state: AppData, input: ClubInput): AppData {
    const club: Club = { ...input, id: newId(), active: true }
    return { ...state, clubs: [...state.clubs, club] }
  },
  updateClub(state: AppData, id: string, input: ClubInput): AppData {
    return { ...state, clubs: state.clubs.map((c) => (c.id === id ? { ...c, ...input } : c)) }
  },
  setClubActive(state: AppData, id: string, active: boolean): AppData {
    return { ...state, clubs: state.clubs.map((c) => (c.id === id ? { ...c, active } : c)) }
  },
  deleteClub(state: AppData, id: string): AppData {
    return { ...state, clubs: state.clubs.filter((c) => c.id !== id) }
  },
}

/** An account nobody belongs to anymore is removed, unless it has payments, charges or a manual price. */
function dropAccountIfUnused(state: AppData, accountId: string): AppData {
  const inUse =
    state.students.some((s) => s.accountId === accountId) ||
    state.payments.some((p) => p.accountId === accountId) ||
    state.extraCharges.some((c) => c.accountId === accountId) ||
    state.overrides.some((o) => o.scope === 'account' && o.targetId === accountId)
  return inUse ? state : { ...state, accounts: state.accounts.filter((a) => a.id !== accountId) }
}

/** An account with a single student is named after that student: their full name. */
export function withIndividualNames(state: AppData): AppData {
  let changed = false
  const accounts = state.accounts.map((account) => {
    const members = state.students.filter((s) => s.accountId === account.id)
    if (members.length !== 1) return account
    const name = fullName(members[0])
    if (name === account.name) return account
    changed = true
    return { ...account, name }
  })
  return changed ? { ...state, accounts } : state
}

/** A student without an existing account gets a new individual billing account. */
function withAccount(
  accounts: Account[],
  accountId: string,
  student: { firstName: string; lastName: string },
): Account[] {
  if (accounts.some((a) => a.id === accountId)) return accounts
  return [...accounts, { id: accountId, name: fullName(student) }]
}
