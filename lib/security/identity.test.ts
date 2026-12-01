import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Principal } from '@/lib/services/types'

const getUserById = vi.fn()
vi.mock('@/lib/supabase/service', () => ({
  getSupabaseService: () => ({ auth: { admin: { getUserById } } }),
}))
const { IdentityChangedError, confirmStillAllowed, resetConfirmed } = await import('./identity')

const ORG = '11111111-1111-4111-8111-111111111111'
const admin: Principal = { role: 'admin', userId: 'u1', email: 'a@b.es', organizationId: ORG }
const user = (app_metadata: unknown, banned_until: string | null = null) => ({
  data: { user: { app_metadata, banned_until } },
  error: null,
})

beforeEach(() => {
  getUserById.mockReset()
  resetConfirmed()
})

describe('confirmStillAllowed', () => {
  it('accepts a user whose role and organization are unchanged, and asks only once a minute', async () => {
    getUserById.mockResolvedValue(user({ role: 'admin', organization_id: ORG }))
    await confirmStillAllowed(admin)
    await confirmStillAllowed(admin)
    expect(getUserById).toHaveBeenCalledTimes(1)
  })

  it('refuses a token whose role was taken away', async () => {
    getUserById.mockResolvedValue(user({ role: 'teacher', organization_id: ORG }))
    await expect(confirmStillAllowed(admin)).rejects.toBeInstanceOf(IdentityChangedError)
  })

  it('refuses a user moved to another organization, deleted or banned', async () => {
    getUserById.mockResolvedValue(user({ role: 'admin', organization_id: 'other' }))
    await expect(confirmStillAllowed(admin)).rejects.toBeInstanceOf(IdentityChangedError)
    getUserById.mockResolvedValue({ data: { user: null }, error: { status: 404, message: 'not found' } })
    await expect(confirmStillAllowed(admin)).rejects.toBeInstanceOf(IdentityChangedError)
    getUserById.mockResolvedValue(user({ role: 'admin', organization_id: ORG }, '2999-01-01T00:00:00Z'))
    await expect(confirmStillAllowed(admin)).rejects.toBeInstanceOf(IdentityChangedError)
  })

  it('does not take an outage for a changed identity, so nobody is signed out by it', async () => {
    getUserById.mockResolvedValue({ data: { user: null }, error: { status: 503, message: 'unavailable' } })
    const failure = await confirmStillAllowed(admin).catch((error: unknown) => error)
    expect(failure).toBeInstanceOf(Error)
    expect(failure).not.toBeInstanceOf(IdentityChangedError)
  })
})
