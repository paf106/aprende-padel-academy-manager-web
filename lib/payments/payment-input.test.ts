import { describe, expect, it } from 'vitest'
import { paymentInputError } from './payment-input'

const ok = { month: '2026-11', amountCents: 3500, method: 'cash' as const, paidOn: '2026-11-19' }
const methods = ['cash', 'bizum'] as const
const today = '2026-11-19'

describe('paymentInputError', () => {
  it('accepts a normal payment, also one made today', () => {
    expect(paymentInputError(ok, methods, today)).toBeNull()
  })
  it('refuses a bad month, amount, method or date', () => {
    expect(paymentInputError({ ...ok, month: '2026-13' }, methods, today)?.message).toContain('mes')
    expect(paymentInputError({ ...ok, amountCents: 0 }, methods, today)?.message).toContain('importe')
    expect(paymentInputError({ ...ok, amountCents: -5 }, methods, today)).not.toBeNull()
    expect(paymentInputError({ ...ok, amountCents: 1_000_001 }, methods, today)).not.toBeNull()
    expect(paymentInputError({ ...ok, amountCents: 12.5 }, methods, today)).not.toBeNull()
    expect(paymentInputError({ ...ok, method: 'transfer' }, methods, today)?.message).toContain('Método')
  })
  it('refuses a payment dated in the future', () => {
    expect(paymentInputError({ ...ok, paidOn: '2026-11-20' }, methods, today)?.message).toContain('fecha')
    expect(paymentInputError({ ...ok, paidOn: 'ayer' }, methods, today)).not.toBeNull()
  })
})

describe('paymentInputError field', () => {
  it('says which field of the form is wrong', () => {
    expect(paymentInputError({ ...ok, amountCents: 0 }, methods, today)?.field).toBe('amount')
    expect(paymentInputError({ ...ok, paidOn: '2027-01-01' }, methods, today)?.field).toBe('date')
    expect(paymentInputError({ ...ok, method: 'transfer' }, methods, today)?.field).toBe('method')
  })
})
