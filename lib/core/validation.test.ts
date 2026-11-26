import { describe, expect, it } from 'vitest'
import { groupSchema, emptyGroupInput } from '@/lib/classes/group-schema'
import { sessionSchema } from '@/lib/classes/session-schema'
import { overrideSchema } from '@/lib/payments/rate-schemas'
import { dateField, monthField, timeField } from '@/lib/core/validation'
import { paymentInputError } from '@/lib/payments/payment-input'

describe('shared field validators', () => {
  it('refuse a day that does not exist, a month 13 and a time of 99:99', () => {
    expect(dateField().safeParse('2026-02-31').success).toBe(false)
    expect(dateField().safeParse('2026-02-28').success).toBe(true)
    expect(monthField().safeParse('2026-13').success).toBe(false)
    expect(monthField().safeParse('2026-12').success).toBe(true)
    expect(timeField().safeParse('99:99').success).toBe(false)
    expect(timeField().safeParse('19:30').success).toBe(true)
  })

  it('are used by the schemas that used to accept anything shaped like a date', () => {
    const group = { ...emptyGroupInput, name: 'G', clubId: 'c', teacherId: 't', startsOn: '2026-02-31' }
    expect(groupSchema.safeParse(group).success).toBe(false)
    expect(groupSchema.safeParse({ ...group, startsOn: '2026-02-27', start: '99:99' }).success).toBe(false)
    expect(
      overrideSchema.safeParse({
        scope: 'student',
        targetId: 'x',
        amountCents: 0,
        reason: 'beca',
        from: '2026-13',
        to: '',
      }).success,
    ).toBe(false)
    expect(sessionSchema.safeParse({ date: '2026-02-31' }).success).toBe(false)
  })

  it('refuse an impossible payment date', () => {
    const input = { month: '2026-11', amountCents: 1000, method: 'cash' as const, paidOn: '2026-02-31' }
    expect(paymentInputError(input, ['cash'], '2026-11-26')?.status).toBe(400)
  })
})
