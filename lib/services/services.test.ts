import { describe, expect, it } from 'vitest'
import { addDays } from '@/lib/core/calendar-nav'
import { localTodayInTimeZone } from '@/lib/core/dates'
import { makeAppData } from '@/lib/data/fixtures'
import { mutations } from '@/lib/data/mutations'
import type { AppData } from '@/lib/data/types'
import { emptyTeacherInput } from '@/lib/classes/teacher-schema'
import { registerPayment, setAttendance, setStatus, updateContactPhone } from '@/lib/services/actions'
import type { Principal } from '@/lib/services/types'
import {
  profileOf,
  studentClassById,
  studentClasses,
  studentPayments,
  teacherAccountIds,
  teacherClassById,
  teacherClasses,
  teacherPayments,
} from '@/lib/services/views'

const today = localTodayInTimeZone('Europe/Madrid')
const range = { from: addDays(today, -30), to: addDays(today, 120) }

function setup() {
  let data = mutations.setSeasonEnd(makeAppData(), addDays(today, 120))
  data = mutations.createTeacher(data, {
    ...emptyTeacherInput,
    firstName: 'Otro',
    clubIds: [data.clubs[0].id],
  })
  const pablo = data.teachers.find((t) => t.firstName === 'Pablo')!
  const otro = data.teachers.find((t) => t.firstName === 'Otro')!
  const madre = data.students.find((s) => s.firstName === 'Madre')!
  const ana = data.students.find((s) => s.firstName === 'Ana')!
  const base = { userId: crypto.randomUUID(), email: 'x@y.es', organizationId: crypto.randomUUID() }
  return {
    data,
    madre,
    ana,
    teacher: { role: 'teacher', teacherId: pablo.id, ...base } as Extract<Principal, { role: 'teacher' }>,
    otherTeacher: { role: 'teacher', teacherId: otro.id, ...base } as Extract<Principal, { role: 'teacher' }>,
    family: { role: 'student', accountId: madre.accountId, studentId: madre.id, ...base } as Extract<
      Principal,
      { role: 'student' }
    >,
    single: { role: 'student', accountId: ana.accountId, studentId: ana.id, ...base } as Extract<
      Principal,
      { role: 'student' }
    >,
  }
}

const must = <T>(result: { ok: true; data: T } | { ok: false; error: string }) => {
  if (!result.ok) throw new Error(result.error)
  return result.data
}

describe('student view', () => {
  it('shows only the classes of the student of the login with the first names of the classmates only', () => {
    const { data, family, single } = setup()
    const classes = studentClasses(data, family, range)
    expect(classes.length).toBeGreaterThan(5)
    expect(classes[0].mine.map((m) => m.name)).toEqual(['Madre Test'])
    expect(classes[0].classmates).toEqual(['Ana'])
    expect(classes[0].title).toBe('Adultos')
    expect(classes[0].club.name).toBe('Pioz')
    expect(classes[0].teacher).toBe('Pablo')
    expect(JSON.stringify(classes)).not.toContain('Ana Test')
    expect(studentClasses(data, single, range)[0].classmates).toEqual(['Madre'])
  })

  it('does not show a class of somebody else', () => {
    const { data, family, teacher } = setup()
    const alone = data.sessions.find((s) => s.groupId && !s.studentIds.includes(family.accountId))!
    const other = data.students.find((s) => s.firstName === 'Luis')!
    const hidden = studentClassById(
      data,
      { ...family, accountId: other.accountId, studentId: other.id },
      alone.id,
    )
    expect(hidden).toBeNull()
    expect(teacherClassById(data, teacher, alone.id)).not.toBeNull()
  })

  it('shows the month charge with the classes that are charged, and the payments', () => {
    const { data, family, madre } = setup()
    const month = data.sessions.find((s) => s.groupId)!.date.slice(0, 7)
    const paid = mutations.addPayment(data, {
      accountId: madre.accountId,
      month,
      amountCents: 1000,
      method: 'bizum',
      paidOn: today,
    })
    const view = studentPayments(paid, family, month)
    expect(view.dueCents).toBeGreaterThan(0)
    expect(view.paidCents).toBe(1000)
    expect(view.members[0].classDates.length).toBeGreaterThan(0)
    expect(view.payments).toEqual([
      expect.objectContaining({ amountCents: 1000, method: 'bizum', voided: false }),
    ])
    const voided = mutations.voidPayment(paid, paid.payments[0].id, 'error')
    expect(studentPayments(voided, family, month).payments[0]).toMatchObject({
      voided: true,
      voidReason: 'error',
    })
    expect(studentPayments(voided, family, month).paidCents).toBe(0)
  })

  it('shows the profile of the student alone', () => {
    const { data, family } = setup()
    expect(profileOf(data, family)).toMatchObject({ role: 'student', email: 'x@y.es' })
    expect((profileOf(data, family) as { members: unknown[] }).members).toHaveLength(1)
  })

  it('changes the phone of adults and the guardian phone of children, and nothing else', () => {
    const { data, family } = setup()
    const next = must(updateContactPhone(data, family, '+34 600 111 222'))
    const self = next.students.find((s) => s.id === family.studentId)!
    expect(self.category === 'adult' ? self.phone : self.guardianPhone).toBe('+34 600 111 222')
    expect(next.students.filter((s) => s.id !== family.studentId)).toEqual(
      data.students.filter((s) => s.id !== family.studentId),
    )
    expect(updateContactPhone(data, family, 'hola').ok).toBe(false)
  })
})

describe('teacher view', () => {
  it('shows only their classes, with the phone of each student', () => {
    const { data, teacher, otherTeacher } = setup()
    const mine = teacherClasses(data, teacher, range)
    expect(mine.length).toBeGreaterThan(5)
    expect(mine[0].students.map((s) => s.name).sort()).toEqual(['Ana Test', 'Madre Test'])
    expect(mine[0].students[0]).toHaveProperty('phone')
    expect(teacherClasses(data, otherTeacher, range)).toEqual([])
  })

  it('a substitute sees the class they give', () => {
    const { data, teacher, otherTeacher } = setup()
    const session = teacherClasses(data, teacher, range)[0]
    const changed = mutations.updateSession(data, session.id, { teacherId: otherTeacher.teacherId })
    expect(teacherClassById(changed, otherTeacher, session.id)).not.toBeNull()
    expect(teacherClassById(changed, teacher, session.id)).toBeNull()
  })
})

describe('teacher actions', () => {
  it('marks attendance of one student or of everybody, only in their own classes', () => {
    const { data, teacher, otherTeacher, madre } = setup()
    const session = teacherClasses(data, teacher, range)[0]
    const one = must(
      setAttendance(data, teacher, { sessionId: session.id, studentId: madre.id, attendance: 'absent' }),
    )
    expect(one.sessions.find((s) => s.id === session.id)?.attendance?.[madre.id]).toBe('absent')
    const all = must(setAttendance(data, teacher, { sessionId: session.id, attendance: 'present' }))
    expect(Object.values(all.sessions.find((s) => s.id === session.id)!.attendance!)).toEqual([
      'present',
      'present',
    ])
    expect(setAttendance(data, otherTeacher, { sessionId: session.id, attendance: 'present' })).toMatchObject(
      { ok: false, status: 404 },
    )
    expect(
      setAttendance(data, teacher, {
        sessionId: session.id,
        studentId: crypto.randomUUID(),
        attendance: 'present',
      }),
    ).toMatchObject({ ok: false, status: 404 })
  })

  it('cannot mark attendance in a cancelled class', () => {
    const { data, teacher } = setup()
    const session = teacherClasses(data, teacher, range)[0]
    const cancelled = mutations.cancelSessions(data, [session.id], 'rain')
    expect(setAttendance(cancelled, teacher, { sessionId: session.id, attendance: 'present' })).toMatchObject(
      { ok: false, status: 409 },
    )
  })

  it('finishes a class that has already happened, but not one that has not', () => {
    const { data, teacher } = setup()
    const future = teacherClasses(data, teacher, { from: addDays(today, 1), to: range.to })[0]
    expect(setStatus(data, teacher, future.id, { status: 'completed' }, today)).toMatchObject({
      ok: false,
      status: 400,
    })
    expect(
      must(setStatus(data, teacher, future.id, { status: 'completed' }, future.date)).sessions.find(
        (s) => s.id === future.id,
      )?.status,
    ).toBe('completed')
  })

  it('cancels with any reason, also days before, and can reopen the class', () => {
    const { data, teacher } = setup()
    const session = teacherClasses(data, teacher, { from: addDays(today, 3), to: range.to })[0]
    const cancelled = must(
      setStatus(data, teacher, session.id, { status: 'cancelled', reason: 'rain' }, today),
    )
    expect(cancelled.sessions.find((s) => s.id === session.id)).toMatchObject({
      status: 'cancelled',
      cancelReason: 'rain',
    })
    const reopened = must(setStatus(cancelled, teacher, session.id, { status: 'pending' }, today))
    expect(reopened.sessions.find((s) => s.id === session.id)?.status).toBe('pending')
    expect(
      setStatus(data, teacher, session.id, { status: 'cancelled', reason: 'inventado' }, today),
    ).toMatchObject({ ok: false, status: 400 })
    expect(
      setStatus(data, teacher, session.id, { status: 'cancelled', reason: 'single_attendee' }, today),
    ).toMatchObject({ ok: false, status: 400 })
    const single = setStatus(
      data,
      teacher,
      session.id,
      { status: 'cancelled', reason: 'single_attendee', creditedStudentIds: [session.students[0].id] },
      today,
    )
    expect(single.ok).toBe(true)
  })

  it('treats a class that is not theirs as if it did not exist', () => {
    const { data, teacher, otherTeacher } = setup()
    const session = teacherClasses(data, teacher, range)[0]
    expect(
      setStatus(data, otherTeacher, session.id, { status: 'completed' }, addDays(today, 90)),
    ).toMatchObject({ ok: false, status: 404 })
  })
})

describe('teacher payments', () => {
  const month = () =>
    makeAppData()
      .sessions.find((s) => s.groupId)!
      .date.slice(0, 7)

  it('lists the accounts of the students of their classes and their own settlement', () => {
    const { data, teacher, otherTeacher, madre } = setup()
    const view = teacherPayments(data, teacher, month(), true)
    expect(view.accounts.map((a) => a.accountId)).toContain(madre.accountId)
    expect(view.settlement.paid).toBeNull()
    expect(teacherPayments(data, otherTeacher, month(), true).accounts).toEqual([])
    expect(teacherPayments(data, teacher, month(), false).accounts).toEqual([])
  })

  it('groups the students by group, with the same account in every group where it appears', () => {
    const { data, teacher, otherTeacher, madre, ana } = setup()
    const view = teacherPayments(data, teacher, month(), true)
    const group = view.groups.find((g) => g.students.some((s) => s.studentId === madre.id))!
    expect(group.students.map((s) => s.studentId)).toEqual(expect.arrayContaining([madre.id, ana.id]))
    expect(group.students.every((s) => view.accounts.some((a) => a.accountId === s.accountId))).toBe(true)
    expect(view.others).toEqual([])
    const second = mutations.createGroup(data, {
      ...data.groups[0],
      name: 'Segundo grupo',
      studentIds: [madre.id],
    })
    const twice = teacherPayments(second, teacher, month(), true)
    expect(twice.groups.filter((g) => g.students.some((s) => s.studentId === madre.id))).toHaveLength(2)
    expect(teacherPayments(data, otherTeacher, month(), true).groups).toEqual([])
    expect(teacherPayments(data, teacher, month(), false)).toMatchObject({ groups: [], others: [] })
  })

  it('registers the payment of a student of theirs and it counts directly', () => {
    const { data, teacher, madre } = setup()
    const input = {
      accountId: madre.accountId,
      month: month(),
      amountCents: 3500,
      method: 'cash' as const,
      paidOn: today,
    }
    const next = must(registerPayment(data, teacher, input, today, true))
    expect(next.payments).toEqual([
      expect.objectContaining({ accountId: madre.accountId, amountCents: 3500 }),
    ])
    expect(
      teacherPayments(next, teacher, month(), true).accounts.find((a) => a.accountId === madre.accountId)
        ?.paidCents,
    ).toBe(3500)
  })

  it('refuses payments of other teachers students, a disabled module, odd amounts, methods and dates', () => {
    const { data, teacher, otherTeacher, madre } = setup()
    const input = {
      accountId: madre.accountId,
      month: month(),
      amountCents: 3500,
      method: 'cash' as const,
      paidOn: today,
    }
    expect(registerPayment(data, otherTeacher, input, today, true)).toMatchObject({ ok: false, status: 403 })
    expect(registerPayment(data, teacher, input, today, false)).toMatchObject({ ok: false, status: 403 })
    expect(registerPayment(data, teacher, { ...input, amountCents: 0 }, today, true)).toMatchObject({
      ok: false,
      status: 400,
    })
    expect(registerPayment(data, teacher, { ...input, amountCents: 12.5 }, today, true)).toMatchObject({
      ok: false,
      status: 400,
    })
    expect(
      registerPayment(data, teacher, { ...input, paidOn: addDays(today, 3) }, today, true),
    ).toMatchObject({ ok: false, status: 400 })
    const noBizum = {
      ...data,
      billing: { ...data.billing, allowedPaymentMethods: ['cash' as const] },
    } satisfies AppData
    expect(registerPayment(noBizum, teacher, { ...input, method: 'bizum' }, today, true)).toMatchObject({
      ok: false,
      status: 400,
    })
    expect(teacherAccountIds(data, teacher.teacherId, month()).has(madre.accountId)).toBe(true)
  })
})
