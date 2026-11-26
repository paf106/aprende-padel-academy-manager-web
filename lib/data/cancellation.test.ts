import { describe, expect, it } from 'vitest'
import { creditApplies } from '@/lib/data/billing'
import { makeAppData } from '@/lib/data/fixtures'
import { mutations } from '@/lib/data/mutations'
import { cancellationReasons } from '@/lib/core/types'
import { cancellationPolicy, configurableCreditReasons } from '@/lib/payments/cancellation-policy'
import { teacherIsPaid } from '@/lib/payments/teacher-pay'

const base = makeAppData()
const session = base.sessions.find((s) => s.status === 'pending' && s.studentIds.length >= 2)!
const [first, second] = session.studentIds
const withCharges = {
  ...base,
  extraCharges: [first, second].map((studentId) => ({
    id: `charge-${studentId}`,
    accountId: base.students.find((s) => s.id === studentId)!.accountId,
    studentId,
    kind: 'private' as const,
    description: 'Clase particular',
    amountCents: 3000,
    month: session.date.slice(0, 7),
    sessionId: session.id,
  })),
}
const chargedAfter = (reason: string, credited?: string[]) =>
  mutations
    .cancelSessions(withCharges, [session.id], reason, credited)
    .extraCharges.filter((c) => c.sessionId === session.id)
    .map((c) => c.studentId)

describe('cancelling a class with extra charges', () => {
  it('removes the charges of reasons that are not charged', () => {
    expect(chargedAfter('rain')).toEqual([])
    expect(chargedAfter('teacher_absent')).toEqual([])
  })

  it('keeps the charges when nobody came, like the monthly fee', () => {
    expect(chargedAfter('no_show')).toEqual([first, second])
  })

  it('keeps the charges of a reason the organization does not credit', () => {
    expect(chargedAfter('other')).toEqual([first, second])
  })

  it('credits only the student who could come when only one student attended', () => {
    expect(chargedAfter('single_attendee', [first])).toEqual([second])
  })
})

describe('cancellation policy', () => {
  it('has a rule for every reason and only one of them pays the teacher', () => {
    expect(Object.keys(cancellationPolicy).sort()).toEqual([...cancellationReasons].sort())
    expect(cancellationReasons.filter((r) => cancellationPolicy[r].teacherPaid)).toEqual(['no_show'])
  })

  it('agrees with teacher pay and with the credit of the monthly fee', () => {
    expect(teacherIsPaid('cancelled', 'no_show')).toBe(true)
    expect(teacherIsPaid('cancelled', 'rain')).toBe(false)
    expect(teacherIsPaid('cancelled', undefined)).toBe(false)
    const cancelled = { ...session, status: 'cancelled' as const }
    expect(creditApplies(base, { ...cancelled, cancelReason: 'no_show' }, first)).toBe(false)
    expect(creditApplies(base, { ...cancelled, cancelReason: 'rain' }, first)).toBe(true)
    expect(creditApplies(base, { ...cancelled, cancelReason: 'other' }, first)).toBe(false)
  })

  it('only offers the reasons an organization can choose', () => {
    expect(configurableCreditReasons).not.toContain('no_show')
    expect(configurableCreditReasons).not.toContain('single_attendee')
    expect(configurableCreditReasons).toContain('rain')
  })
})
