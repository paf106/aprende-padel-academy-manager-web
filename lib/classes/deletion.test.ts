import { describe, expect, it } from 'vitest'
import { clubUsage, groupUsage, studentUsage, teacherUsage } from '@/lib/classes/deletion'
import { makeAppData } from '@/lib/data/fixtures'
import { mutations } from '@/lib/data/mutations'

const state = makeAppData()
const student = state.students[0]
const teacher = state.teachers[0]

describe('what a student or a teacher is tied to', () => {
  it('counts the real payments and extra charges of a student, not a guess from their groups', () => {
    const alone = { ...state, groups: [], students: [student], extraCharges: [], payments: [] }
    expect(studentUsage(alone, student.id)).toEqual({ groups: 0, charges: 0 })

    const paid = mutations.addPayment(alone, {
      accountId: student.accountId,
      month: '2026-11',
      amountCents: 3500,
      method: 'cash',
      paidOn: '2026-11-02',
    })
    expect(studentUsage(paid, student.id)).toEqual({ groups: 0, charges: 1 })

    const charged = {
      ...alone,
      extraCharges: [
        {
          id: 'c1',
          accountId: student.accountId,
          studentId: student.id,
          kind: 'drop_in' as const,
          description: 'Clase suelta',
          amountCents: 1500,
          month: '2026-11',
        },
      ],
    }
    expect(studentUsage(charged, student.id).charges).toBe(1)
  })

  it('does not tie a student to the payments of an account they share with someone else', () => {
    const other = { ...student, id: 'other', firstName: 'Otro' }
    const shared = mutations.addPayment(
      { ...state, groups: [], students: [student, other], extraCharges: [], payments: [] },
      {
        accountId: student.accountId,
        month: '2026-11',
        amountCents: 3500,
        method: 'cash',
        paidOn: '2026-11-02',
      },
    )
    expect(studentUsage(shared, student.id).charges).toBe(0)
  })

  it('counts the classes and settlements of a teacher even when no group is left', () => {
    const session = state.sessions.find((s) => s.teacherId === teacher.id)
    const onlyTheirClass = {
      ...state,
      groups: [],
      sessions: session ? [session] : [],
      teacherSettlements: [],
    }
    expect(teacherUsage(onlyTheirClass, teacher.id).sessions).toBe(session ? 1 : 0)
    const settled = {
      ...onlyTheirClass,
      teacherSettlements: [
        {
          id: 's1',
          teacherId: teacher.id,
          month: '2026-10',
          paidOn: '2026-11-02',
          amountCents: 9000,
          sessions: 4,
          hours: 6,
        },
      ],
    }
    expect(teacherUsage(settled, teacher.id).settlements).toBe(1)
  })

  it('counts what a club and a group are tied to', () => {
    const group = state.groups[0]
    expect(clubUsage(state, group.clubId).groups).toBeGreaterThan(0)
    expect(
      groupUsage({ sessions: [{ ...state.sessions[0], groupId: group.id, status: 'completed' }] }, group.id),
    ).toEqual({ completedSessions: 1 })
  })
})
