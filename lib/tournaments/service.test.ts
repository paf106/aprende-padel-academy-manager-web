import { beforeEach, describe, expect, it, vi } from 'vitest'

// A fake of the Supabase client: every query ends by taking the next prepared answer, in the order the service asks.
const answers: unknown[] = []
const next = () => answers.shift() ?? { data: null, error: null }
const query: Record<string, unknown> = new Proxy(
  {},
  {
    get: (_, key) => {
      if (key === 'then') return (resolve: (value: unknown) => unknown) => resolve(next())
      if (key === 'maybeSingle' || key === 'single') return () => Promise.resolve(next())
      if (key === 'rpc') return () => Promise.resolve(next())
      return () => query
    },
  },
)
vi.mock('@/lib/supabase/service', () => ({
  getSupabaseService: () => ({ schema: () => query, rpc: query.rpc }),
}))
const { updateTournament, setTournamentStatus } = await import('./service')
const { emptyTournamentInput } = await import('./schema')

const who = { organizationId: 'org', userId: 'user', email: 'a@b.es' }
const input = { ...emptyTournamentInput, clubId: 'club', date: '2026-12-10', deadlineDate: '2026-12-09' }
const row = { id: 'event' }

beforeEach(() => {
  answers.length = 0
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('tournament service errors', () => {
  it('does not report a database failure as a missing club', async () => {
    answers.push({ data: null, error: { code: '08006', message: 'connection lost' } })
    await expect(updateTournament(who, 'event', input)).rejects.toThrow(/check the club/)
  })

  it('says so when the waiting list could not be updated after a save', async () => {
    answers.push(
      { data: row, error: null }, // the club exists
      { data: row, error: null }, // the tournament was updated
      { data: null, error: { code: 'XX000', message: 'boom' } }, // reconcile fails
      { data: null, error: null }, // the audit row is written
    )
    const result = await updateTournament(who, 'event', input)
    expect(result).toMatchObject({ ok: false, code: 'failed' })
    expect(result.ok === false && result.message).toMatch(/lista de espera/)
  })

  it('keeps a saved status even when the audit row cannot be written', async () => {
    answers.push(
      { data: row, error: null }, // the status was updated
      { data: null, error: { code: 'XX000', message: 'audit down' } }, // the audit row fails
      { data: null, error: null }, // getTournament: no tournament row (stops there)
    )
    const result = await setTournamentStatus(who, 'event', 'cancelled', 'lluvia')
    expect(result).toMatchObject({ ok: false, code: 'not_found' })
    expect(console.error).toHaveBeenCalledWith(
      'tournament audit failed',
      expect.objectContaining({ id: 'event' }),
    )
  })
})
