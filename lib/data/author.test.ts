import { describe, expect, it } from 'vitest'
import { makeAppData } from '@/lib/data/fixtures'
import { mutations } from '@/lib/data/mutations'
import { stampAuthor } from './author'

describe('stampAuthor', () => {
  it('puts the signed-in email on a new payment and leaves the others alone', () => {
    const before = makeAppData()
    const account = before.accounts[0]
    const after = mutations.addPayment(before, {
      accountId: account.id,
      month: '2026-11',
      amountCents: 1000,
      method: 'cash',
      paidOn: '2026-11-10',
    })
    const stamped = stampAuthor(before, after, 'admin@academia.es')
    const added = stamped.payments.find((p) => !before.payments.some((old) => old.id === p.id))
    expect(added?.createdByEmail).toBe('admin@academia.es')
    for (const old of before.payments) {
      expect(stamped.payments.find((p) => p.id === old.id)).toBe(after.payments.find((p) => p.id === old.id))
    }
  })

  it('returns the same data when nothing about payments or settlements changed', () => {
    const before = makeAppData()
    const student = before.students[0]
    const after = mutations.setStudentActive(before, student.id, !student.active)
    expect(stampAuthor(before, after, 'admin@academia.es')).toBe(after)
    expect(stampAuthor(before, after, undefined)).toBe(after)
  })
})
