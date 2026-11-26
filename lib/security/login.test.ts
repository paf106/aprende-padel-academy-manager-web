import { beforeEach, describe, expect, it, vi } from 'vitest'

const signIn = vi.fn()
const limit = vi.fn()
vi.mock('@/lib/supabase/server', () => ({
  getSupabaseServer: async () => ({ auth: { signInWithPassword: signIn } }),
}))
vi.mock('next/headers', () => ({ headers: async () => new Headers({ 'x-forwarded-for': '1.2.3.4' }) }))
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`)
  },
}))
vi.mock('@/lib/security/shared-rate-limit', () => ({
  clientAddress: () => '1.2.3.4',
  sharedRateLimit: (...args: unknown[]) => limit(...args),
}))
const { login } = await import('@/app/login/actions')

const form = (email: string, password: string) => {
  const data = new FormData()
  data.set('email', email)
  data.set('password', password)
  return data
}

beforeEach(() => {
  signIn.mockReset()
  limit.mockReset()
  limit.mockResolvedValue({ allowed: true, remaining: 5, resetSeconds: 60 })
})

describe('login', () => {
  it('counts the attempt by email and by address before trying the password', async () => {
    signIn.mockResolvedValue({ error: { message: 'bad' } })
    await login(null, form('Ana@Club.es', 'secret'))
    expect(limit).toHaveBeenCalledWith('login:email:ana@club.es', 10, 900)
    expect(limit).toHaveBeenCalledWith('login:address:1.2.3.4', 30, 900)
  })

  it('refuses without asking Supabase once a limit is exceeded', async () => {
    limit.mockResolvedValueOnce({ allowed: false, remaining: 0, resetSeconds: 60 })
    const message = await login(null, form('ana@club.es', 'secret'))
    expect(message).toMatch(/Demasiados intentos/)
    expect(signIn).not.toHaveBeenCalled()
  })

  it('does not reject a short password before checking it (the policy applies when it is set)', async () => {
    signIn.mockResolvedValue({ error: { message: 'bad' } })
    await login(null, form('ana@club.es', 'abc'))
    expect(signIn).toHaveBeenCalled()
  })
})
