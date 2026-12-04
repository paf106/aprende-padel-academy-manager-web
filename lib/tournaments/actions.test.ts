import { beforeEach, describe, expect, it, vi } from 'vitest'

const modules = vi.hoisted(() => ({ enabled: ['tournaments'] as string[], signedIn: true }))
const service = vi.hoisted(() => ({
  createTournament: vi.fn(),
  deleteTournament: vi.fn(),
  getTournament: vi.fn(),
  removeEntry: vi.fn(),
}))

vi.mock('@/lib/auth', () => ({
  currentAdmin: async () =>
    modules.signedIn ? { organizationId: 'org', userId: 'u', email: 'a@b.es' } : null,
}))
vi.mock('@/lib/enabled-modules', () => ({ getEnabledModules: async () => modules.enabled }))
vi.mock('@/lib/tournaments/service', () => service)
vi.mock('@/lib/db/store-image', () => ({ storeImage: vi.fn() }))

const { SESSION_EXPIRED } = await import('@/lib/security/identity')
const { createTournamentAction, deleteTournamentAction, removeEntryAction } =
  await import('@/lib/tournaments/actions')

beforeEach(() => {
  modules.enabled = ['tournaments']
  modules.signedIn = true
  Object.values(service).forEach((fn) => fn.mockReset())
})

describe('tournament actions', () => {
  it('refuse everything when the organization does not have the module', async () => {
    modules.enabled = []
    expect(await deleteTournamentAction('6f1c2b3a-1111-4111-8111-111111111111')).toMatchObject({ ok: false })
    expect(service.deleteTournament).not.toHaveBeenCalled()
  })

  it('answer "session expired" instead of redirecting when the session ended', async () => {
    modules.signedIn = false
    expect(await deleteTournamentAction('6f1c2b3a-1111-4111-8111-111111111111')).toEqual({
      ok: false,
      error: SESSION_EXPIRED,
    })
    expect(service.deleteTournament).not.toHaveBeenCalled()
  })

  it('refuse an id that is not a uuid before touching the database', async () => {
    expect(await deleteTournamentAction('1; drop table')).toEqual({
      ok: false,
      error: 'El identificador no es válido.',
    })
    expect(await removeEntryAction('6f1c2b3a-1111-4111-8111-111111111111', 'x')).toMatchObject({ ok: false })
    expect(service.deleteTournament).not.toHaveBeenCalled()
    expect(service.removeEntry).not.toHaveBeenCalled()
  })

  it('answer field errors for an invalid tournament and do not create it', async () => {
    const result = await createTournamentAction({} as never)
    expect(result).toMatchObject({ ok: false, error: 'Revisa los datos del torneo.' })
    expect(Object.keys((result as { errors?: object }).errors ?? {}).length).toBeGreaterThan(0)
    expect(service.createTournament).not.toHaveBeenCalled()
  })
})
