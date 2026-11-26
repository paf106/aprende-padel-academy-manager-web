import { beforeEach, describe, expect, it, vi } from 'vitest'

// Every query ends by taking the next prepared answer, in the order the module asks.
const answers: unknown[] = []
const calls: string[] = []
const next = () => answers.shift() ?? { data: null, error: null }
const query: Record<string, unknown> = new Proxy(
  {},
  {
    get: (_, key: string) => {
      if (key === 'then') return (resolve: (value: unknown) => unknown) => resolve(next())
      if (key === 'single') return () => Promise.resolve(next())
      return () => {
        calls.push(key)
        return query
      }
    },
  },
)
vi.mock('@/lib/supabase/service', () => ({
  getSupabaseService: () => ({ schema: () => ({ from: () => query }) }),
}))
const { beginIdempotent, IN_PROGRESS_MS } = await import('./idempotency')

const scope = { organizationId: 'org', userId: 'user' }
const NOW = Date.parse('2026-11-26T12:00:00Z')
const duplicate = { error: { code: '23505', message: 'duplicate key' } }
const stored = (status: number | null, ageMs: number, hash = 'h') => ({
  data: { request_hash: hash, status, response: { ok: 1 }, created_at: new Date(NOW - ageMs).toISOString() },
  error: null,
})

beforeEach(() => {
  answers.length = 0
  calls.length = 0
  vi.spyOn(Math, 'random').mockReturnValue(0.5)
})

describe('beginIdempotent', () => {
  it('reserves a new key', async () => {
    answers.push({ error: null })
    expect(await beginIdempotent(scope, 'key', 'h', NOW)).toEqual({ state: 'new' })
  })

  it('replays the stored answer of a finished request', async () => {
    answers.push(duplicate, stored(201, 5_000))
    expect(await beginIdempotent(scope, 'key', 'h', NOW)).toEqual({
      state: 'replay',
      status: 201,
      response: { ok: 1 },
    })
  })

  it('refuses a key reused for a different request', async () => {
    answers.push(duplicate, stored(201, 5_000, 'other'))
    expect(await beginIdempotent(scope, 'key', 'h', NOW)).toEqual({ state: 'mismatch' })
  })

  it('tells a quick retry that the first request is still running', async () => {
    answers.push(duplicate, stored(null, 5_000))
    expect(await beginIdempotent(scope, 'key', 'h', NOW)).toEqual({ state: 'in_progress' })
  })

  it('gives the key to the retry when the first request never finished', async () => {
    answers.push(duplicate, stored(null, IN_PROGRESS_MS + 1_000), { error: null }, { error: null })
    expect(await beginIdempotent(scope, 'key', 'h', NOW)).toEqual({ state: 'new' })
    expect(calls).toContain('delete')
  })

  it('does not run twice when two retries take the stale key over at the same time', async () => {
    answers.push(duplicate, stored(null, IN_PROGRESS_MS + 1_000), { error: null }, duplicate)
    expect(await beginIdempotent(scope, 'key', 'h', NOW)).toEqual({ state: 'in_progress' })
  })

  it('does not hide a database failure', async () => {
    answers.push({ error: { code: '08006', message: 'connection lost' } })
    await expect(beginIdempotent(scope, 'key', 'h', NOW)).rejects.toThrow(/reserve an idempotency key/)
  })
})
