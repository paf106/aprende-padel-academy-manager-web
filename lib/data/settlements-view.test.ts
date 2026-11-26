import { describe, expect, it } from 'vitest'
import { monthMargin, pendingSettlements, settlementRecord } from '@/lib/data/billing'

const state = {
  teacherSettlements: [
    {
      id: 's1',
      teacherId: 'ana',
      month: '2026-11',
      paidOn: '2026-12-01',
      amountCents: 9000,
      sessions: 4,
      hours: 6,
    },
  ],
}
const rows = [
  { teacherId: 'ana', totalCents: 9000 },
  { teacherId: 'ben', totalCents: 4500 },
  { teacherId: 'cleo', totalCents: 0 },
]

describe('teacher settlements of a month', () => {
  it('finds the payment of a teacher for that month only', () => {
    expect(settlementRecord(state, 'ana', '2026-11')?.id).toBe('s1')
    expect(settlementRecord(state, 'ana', '2026-10')).toBeUndefined()
  })

  it('keeps pending only the settlements with something to pay that are not paid yet', () => {
    expect(pendingSettlements(state, rows, '2026-11').map((r) => r.teacherId)).toEqual(['ben'])
    expect(pendingSettlements(state, rows, '2026-12').map((r) => r.teacherId)).toEqual(['ana', 'ben'])
  })
})

describe('monthMargin', () => {
  it('is what was collected minus what the teachers earn', () => {
    expect(monthMargin([{ paidCents: 5000 }, { paidCents: 2500 }], rows)).toEqual({
      paidCents: 7500,
      teacherCostCents: 13500,
      marginCents: -6000,
    })
  })
})
