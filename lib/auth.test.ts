import { beforeEach, describe, expect, it, vi } from 'vitest'

process.env.SUPABASE_SECRET_KEY = 'test-secret'
const getClaims = vi.fn()
const confirm = vi.fn()
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  cache: <T>(fn: T) => fn,
}))
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`)
  },
}))
vi.mock('@/lib/supabase/server', () => ({ getSupabaseServer: async () => ({ auth: { getClaims } }) }))
vi.mock('@/lib/security/identity', async (original) => ({
  ...(await original<typeof import('@/lib/security/identity')>()),
  confirmStillAllowed: (...args: unknown[]) => confirm(...args),
}))
const { IdentityChangedError } = await import('@/lib/security/identity')
const { currentAdmin, requireAdminOrg } = await import('./auth')

const ORG = '11111111-1111-4111-8111-111111111111'
const signedIn = (app_metadata: unknown) =>
  getClaims.mockResolvedValue({
    data: { claims: { sub: 'user-1', email: 'a@b.es', app_metadata } },
    error: null,
  })

beforeEach(() => {
  getClaims.mockReset()
  confirm.mockReset()
  confirm.mockResolvedValue(undefined)
})

describe('currentAdmin', () => {
  it('returns the administrator once the current role was confirmed', async () => {
    signedIn({ role: 'admin', organization_id: ORG })
    expect(await currentAdmin()).toEqual({ organizationId: ORG, userId: 'user-1', email: 'a@b.es' })
    expect(confirm).toHaveBeenCalledWith({
      role: 'admin',
      organizationId: ORG,
      userId: 'user-1',
      email: 'a@b.es',
    })
  })

  it('refuses an administrator whose role was taken away after the token was issued', async () => {
    signedIn({ role: 'admin', organization_id: ORG })
    confirm.mockRejectedValue(new IdentityChangedError())
    expect(await currentAdmin()).toBeNull()
  })

  it('reports an outage of the check instead of treating it as a refusal', async () => {
    signedIn({ role: 'admin', organization_id: ORG })
    confirm.mockRejectedValue(new Error('auth is down'))
    await expect(currentAdmin()).rejects.toThrow('auth is down')
  })

  it('refuses teachers, students and users without an organization without asking anyone', async () => {
    for (const meta of [{ role: 'teacher', organization_id: ORG }, { role: 'admin' }, undefined]) {
      signedIn(meta)
      expect(await currentAdmin()).toBeNull()
    }
    expect(confirm).not.toHaveBeenCalled()
  })

  it('sends a refused administrator to the login page', async () => {
    signedIn({ role: 'teacher', organization_id: ORG })
    await expect(requireAdminOrg()).rejects.toThrow('redirect:/login?error=unauthorized&r=')
  })
})
