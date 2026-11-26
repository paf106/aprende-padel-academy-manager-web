import { describe, expect, it } from 'vitest'
import { settlementError, voidError } from '@/lib/data/ledger-rules'

const teachers = [{ id: 'ana' }] as never
const paid = {
  id: 's1',
  teacherId: 'ana',
  month: '2026-10',
  paidOn: '2026-11-02',
  amountCents: 9000,
  sessions: 4,
  hours: 6,
}
const state = { teachers, teacherSettlements: [paid] }
const input = { teacherId: 'ana', month: '2026-11', paidOn: '2026-11-16', amountCents: 9000 }
const today = '2026-11-16'

describe('settlementError', () => {
  it('accepts a month that has something to pay and was not paid yet', () => {
    expect(settlementError(state, input, today)).toBeNull()
  })

  it('refuses an unknown teacher, a bad month, a future or impossible date, and nothing to pay', () => {
    expect(settlementError(state, { ...input, teacherId: 'x' }, today)?.status).toBe(404)
    expect(settlementError(state, { ...input, month: '2026-13' }, today)?.status).toBe(400)
    expect(settlementError(state, { ...input, paidOn: '2026-11-17' }, today)?.status).toBe(400)
    expect(settlementError(state, { ...input, paidOn: '2026-02-31' }, today)?.status).toBe(400)
    expect(settlementError(state, { ...input, amountCents: 0 }, today)?.code).toBe('nothing_to_settle')
  })

  it('refuses a month that is already paid', () => {
    expect(settlementError(state, { ...input, month: '2026-10' }, today)?.code).toBe(
      'settlement_already_paid',
    )
  })
})

describe('voidError', () => {
  const payments = [
    { id: 'p1', accountId: 'a', month: '2026-11', amountCents: 1000, method: 'cash', paidOn: '2026-11-02' },
    { id: 'p2', accountId: 'a', month: '2026-11', amountCents: 500, method: 'cash', paidOn: '2026-11-03' },
    {
      id: 'v2',
      accountId: 'a',
      month: '2026-11',
      amountCents: 500,
      method: 'cash',
      paidOn: '2026-11-04',
      reversesId: 'p2',
    },
  ] as never

  it('accepts an active payment with a reason', () => {
    expect(voidError({ payments }, 'p1', 'me equivoqué')).toBeNull()
  })

  it('refuses a missing payment, a void entry, a payment already voided and an empty reason', () => {
    expect(voidError({ payments }, 'nope', 'x')?.code).toBe('payment_not_found')
    expect(voidError({ payments }, 'v2', 'x')?.code).toBe('payment_not_found')
    expect(voidError({ payments }, 'p2', 'x')?.code).toBe('payment_already_voided')
    expect(voidError({ payments }, 'p1', '  ')?.status).toBe(400)
  })
})
