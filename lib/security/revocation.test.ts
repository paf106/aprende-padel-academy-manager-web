import { beforeEach, describe, expect, it } from 'vitest'
import { signRevocation, verifyRevocation } from '@/lib/security/revocation'

beforeEach(() => {
  process.env.SUPABASE_SECRET_KEY = 'test-secret'
})

describe('revocation token', () => {
  const now = Date.UTC(2026, 11, 4, 10, 0, 0)

  it('is accepted for the same user within a few minutes', () => {
    const token = signRevocation('user-1', now)
    expect(verifyRevocation('user-1', token, now + 60_000)).toBe(true)
  })
  it('is refused for another user, after the window, with no token or a forged one', () => {
    const token = signRevocation('user-1', now)
    expect(verifyRevocation('user-2', token, now)).toBe(false)
    expect(verifyRevocation('user-1', token, now + 10 * 60_000)).toBe(false)
    expect(verifyRevocation('user-1', null, now)).toBe(false)
    expect(verifyRevocation('user-1', `${Math.floor(now / 60_000)}.forged`, now)).toBe(false)
  })
})
