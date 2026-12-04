import { describe, expect, it } from 'vitest'
import { chargeTotals } from '@/lib/data/billing'
import { paymentSurplusCents, samePayment } from '@/lib/data/ledger-rules'
import type { AppData } from '@/lib/data/types'

const payment = (extra: object) =>
  ({
    id: 'p',
    accountId: 'a',
    month: '2026-12',
    paidOn: '2026-12-01',
    amountCents: 2500,
    ...extra,
  }) as AppData['payments'][number]

describe('ledger helpers', () => {
  it('finds a payment already entered with the same data, but not a voided one or another amount', () => {
    const input = { accountId: 'a', month: '2026-12', paidOn: '2026-12-01', amountCents: 2500 }
    expect(samePayment([payment({})], input)?.id).toBe('p')
    expect(samePayment([payment({ reversesId: 'x' })], input)).toBeUndefined()
    expect(samePayment([payment({ amountCents: 3000 })], input)).toBeUndefined()
    expect(samePayment([payment({})], { ...input, amountCents: null })).toBeUndefined()
  })

  it('says how much of a payment is credit for the next month', () => {
    expect(paymentSurplusCents({ paidCents: 1000, dueCents: 3500 }, 2000)).toBe(0)
    expect(paymentSurplusCents({ paidCents: 1000, dueCents: 3500 }, 3000)).toBe(500)
  })

  it('adds what is due, paid and owed', () => {
    expect(
      chargeTotals([
        { dueCents: 3500, paidCents: 3500, debtCents: 0 },
        { dueCents: 2500, paidCents: 0, debtCents: 2500 },
      ]),
    ).toEqual({ due: 6000, paid: 3500, debt: 2500 })
  })
})
