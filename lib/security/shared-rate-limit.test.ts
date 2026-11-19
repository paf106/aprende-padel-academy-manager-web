import { afterEach, describe, expect, it, vi } from 'vitest'

const rpc = vi.fn()
vi.mock('@/lib/supabase/service', () => ({ getSupabaseService: () => ({ rpc }) }))
const { clientAddress, sharedRateLimit } = await import('./shared-rate-limit')

afterEach(() => {
  rpc.mockReset()
})

describe('sharedRateLimit', () => {
  it('asks the database to count one hit and returns its answer', async () => {
    rpc.mockResolvedValue({ data: [{ allowed: false, remaining: 0, reset_seconds: 42 }], error: null })
    expect(await sharedRateLimit('login:ip:1.2.3.4', 5, 60)).toEqual({
      allowed: false,
      remaining: 0,
      resetSeconds: 42,
    })
    expect(rpc).toHaveBeenCalledWith('rate_limit_hit', {
      p_key: 'login:ip:1.2.3.4',
      p_max: 5,
      p_window_seconds: 60,
    })
  })

  it('lets the request through when the database cannot be reached', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    rpc.mockResolvedValue({ data: null, error: { message: 'down' } })
    expect((await sharedRateLimit('k', 5, 60)).allowed).toBe(true)
    rpc.mockRejectedValue(new Error('network'))
    expect((await sharedRateLimit('k', 5, 60)).allowed).toBe(true)
    spy.mockRestore()
  })
})

describe('clientAddress', () => {
  it('takes the first address of x-forwarded-for', () => {
    expect(clientAddress(new Headers({ 'x-forwarded-for': '9.9.9.9, 10.0.0.1' }))).toBe('9.9.9.9')
  })
  it('falls back to x-real-ip and then to local', () => {
    expect(clientAddress(new Headers({ 'x-real-ip': '8.8.8.8' }))).toBe('8.8.8.8')
    expect(clientAddress(new Headers())).toBe('local')
  })
})
