import { beforeEach, describe, expect, it, vi } from 'vitest'

const rpc = vi.fn()
const currentAdmin = vi.fn()
vi.mock('@/lib/auth', () => ({ currentAdmin: () => currentAdmin() }))
vi.mock('@/lib/supabase/server', () => ({ getSupabaseServer: async () => ({ rpc }) }))
const { persistChanges } = await import('./persist')

const ID = '11111111-1111-4111-8111-111111111111'
const invalid = { ok: false, error: 'Los cambios no son válidos.' }

beforeEach(() => {
  rpc.mockReset()
  currentAdmin.mockReset()
  currentAdmin.mockResolvedValue({ organizationId: 'org', userId: 'u', email: 'a@b.es' })
})

describe('persistChanges', () => {
  it('says the session ended instead of redirecting, so the screen keeps what was typed', async () => {
    currentAdmin.mockResolvedValue(null)
    const result = await persistChanges({ deletes: {}, upserts: { 'core.clubs': [{ id: ID }] } })
    expect(result).toMatchObject({ ok: false, expired: true })
    expect(await persistChanges({ deletes: {}, upserts: {} })).toMatchObject({ expired: true })
    expect(rpc).not.toHaveBeenCalled()
  })

  it('does not take a failure of the role check for an ended session', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    currentAdmin.mockRejectedValue(new Error('auth is down'))
    const result = await persistChanges({ deletes: {}, upserts: { 'core.clubs': [{ id: ID }] } })
    expect(result).toMatchObject({ ok: false })
    expect(result).not.toHaveProperty('expired')
    expect(rpc).not.toHaveBeenCalled()
    spy.mockRestore()
  })

  it('refuses a payload that is not a set of row lists', async () => {
    expect(await persistChanges('x' as never)).toEqual(invalid)
    expect(await persistChanges({ deletes: {}, upserts: { 'core.clubs': 'no' } } as never)).toEqual(invalid)
    expect(await persistChanges({ deletes: {}, upserts: { 'core.clubs': [1] } } as never)).toEqual(invalid)
    expect(rpc).not.toHaveBeenCalled()
  })

  it('refuses unknown tables, including the audit log', async () => {
    expect(await persistChanges({ deletes: {}, upserts: { 'core.audit_log': [{ id: ID }] } })).toEqual(
      invalid,
    )
    expect(await persistChanges({ deletes: { 'auth.users': [{ id: ID }] }, upserts: {} })).toEqual(invalid)
    expect(rpc).not.toHaveBeenCalled()
  })

  it('refuses ids that are not UUIDs', async () => {
    const changes = { deletes: {}, upserts: { 'core.clubs': [{ id: "1' or '1'='1" }] } }
    expect(await persistChanges(changes)).toEqual(invalid)
    expect(rpc).not.toHaveBeenCalled()
  })

  it('refuses more rows than one save allows', async () => {
    const rows = Array.from({ length: 5001 }, () => ({ id: ID }))
    expect(await persistChanges({ deletes: {}, upserts: { 'core.clubs': rows } })).toEqual(invalid)
  })

  it('saves valid changes and hides the database error from the user', async () => {
    rpc.mockResolvedValueOnce({ error: null })
    const changes = { deletes: {}, upserts: { 'core.clubs': [{ id: ID, name: 'Sede' }] } }
    expect(await persistChanges(changes)).toEqual({ ok: true })
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    rpc.mockResolvedValueOnce({ error: { code: 'XX000', message: 'relation secret_table broke' } })
    const failed = await persistChanges(changes)
    expect(failed.ok).toBe(false)
    expect(JSON.stringify(failed)).not.toContain('secret_table')
    spy.mockRestore()
  })
})
