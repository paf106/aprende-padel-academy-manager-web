import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Principal } from '@/lib/services/types'

const loadAppData = vi.fn()
const rpc = vi.fn()
vi.mock('@/lib/db/load', () => ({
  HISTORY_MONTHS: 14,
  loadAppData: (...args: unknown[]) => loadAppData(...args),
}))
vi.mock('@/lib/supabase/service', () => ({ getSupabaseService: () => ({ rpc }) }))

const { createContext, forgetSharedRead } = await import('./context')
const { makeAppData } = await import('@/lib/data/fixtures')
const { mutations } = await import('@/lib/data/mutations')

const admin = (organizationId: string): Principal => ({
  role: 'admin',
  userId: 'u1',
  email: 'a@b.es',
  organizationId,
})
const state = (n: number) => ({ n }) as never

beforeEach(() => {
  loadAppData.mockReset()
  rpc.mockReset()
  forgetSharedRead('org-a')
  forgetSharedRead('org-b')
})

describe('shared reads', () => {
  it('lets GET requests of the same organization share one load', async () => {
    loadAppData.mockResolvedValue(state(1))
    await createContext(admin('org-a'), { shareRead: true })
      .data()
      .catch(() => undefined)
    await createContext(admin('org-a'), { shareRead: true })
      .data()
      .catch(() => undefined)
    expect(loadAppData).toHaveBeenCalledTimes(1)
  })

  it('never shares data between organizations', async () => {
    loadAppData.mockResolvedValue(state(1))
    await createContext(admin('org-a'), { shareRead: true })
      .data()
      .catch(() => undefined)
    await createContext(admin('org-b'), { shareRead: true })
      .data()
      .catch(() => undefined)
    expect(loadAppData).toHaveBeenCalledTimes(2)
  })

  it('reads fresh data for requests that can write', async () => {
    loadAppData.mockResolvedValue(state(1))
    await createContext(admin('org-a'), { shareRead: true })
      .data()
      .catch(() => undefined)
    await createContext(admin('org-a'))
      .data()
      .catch(() => undefined)
    expect(loadAppData).toHaveBeenCalledTimes(2)
  })

  it('does not keep a failed read', async () => {
    loadAppData.mockRejectedValueOnce(new Error('boom')).mockResolvedValue(state(2))
    await expect(createContext(admin('org-a'), { shareRead: true }).data()).rejects.toThrow('boom')
    await createContext(admin('org-a'), { shareRead: true })
      .data()
      .catch(() => undefined)
    expect(loadAppData).toHaveBeenCalledTimes(2)
  })

  it('drops the shared read after a save', async () => {
    const before = makeAppData()
    const after = mutations.setStudentActive(before, before.students[0].id, !before.students[0].active)
    loadAppData.mockResolvedValue(before)
    rpc.mockResolvedValue({ error: null })
    await createContext(admin('org-a'), { shareRead: true })
      .data()
      .catch(() => undefined)
    expect(loadAppData).toHaveBeenCalledTimes(1)
    await createContext(admin('org-a')).save(before, after)
    expect(rpc).toHaveBeenCalledTimes(1)
    await createContext(admin('org-a'), { shareRead: true })
      .data()
      .catch(() => undefined)
    expect(loadAppData).toHaveBeenCalledTimes(2)
  })
})
