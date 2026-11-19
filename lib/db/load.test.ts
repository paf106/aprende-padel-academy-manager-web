import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import { TABLES, tableName } from '@/lib/db/mapping'
import { loadAppData } from '@/lib/db/load'

vi.mock('@/lib/auth', () => ({ getCurrentClaims: async () => null }))
vi.mock('@/lib/supabase/server', () => ({ getSupabaseServer: async () => ({}) }))

const ORG = '00000000-0000-0000-0000-000000000001'
const emptyTables = () => Object.fromEntries(TABLES.map((spec) => [tableName(spec), []]))

describe('loadAppData', () => {
  it('reads everything with one call to load_app_data', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: emptyTables(), error: null })
    const schema = vi.fn()
    const client = { rpc, schema } as unknown as SupabaseClient
    const data = await loadAppData({ today: '2026-11-19', service: { client, organizationId: ORG } })
    expect(rpc).toHaveBeenCalledTimes(1)
    expect(rpc).toHaveBeenCalledWith('load_app_data', {
      p_org: ORG,
      p_from_date: '2025-09-01',
      p_from_month: '2025-09',
    })
    expect(schema).not.toHaveBeenCalled()
    expect(data.students).toEqual([])
  })

  it('reads table by table when the function is not in the database yet', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: { code: 'PGRST202', message: 'not found' } })
    const query = {
      select: () => query,
      eq: () => query,
      gte: () => query,
      order: () => query,
      range: async () => ({ data: [], error: null }),
    }
    const schema = vi.fn(() => ({ from: () => query }))
    const client = { rpc, schema } as unknown as SupabaseClient
    await loadAppData({ today: '2026-11-19', service: { client, organizationId: ORG } })
    expect(schema).toHaveBeenCalledTimes(TABLES.length)
  })

  it('fails with a plain message on any other error', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const rpc = vi.fn().mockResolvedValue({ data: null, error: { code: '42501', message: 'denied' } })
    const client = { rpc } as unknown as SupabaseClient
    await expect(
      loadAppData({ today: '2026-11-19', service: { client, organizationId: ORG } }),
    ).rejects.toThrow('No se pudieron leer los datos')
    spy.mockRestore()
  })
})
