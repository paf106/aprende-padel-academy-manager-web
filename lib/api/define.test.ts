import { beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'

const state = vi.hoisted(() => ({
  principal: {
    role: 'teacher',
    userId: 'u1',
    email: 'a@b.es',
    organizationId: 'o',
    teacherId: 't',
  } as Record<string, unknown> | null,
}))
const idem = vi.hoisted(() => ({
  store: new Map<string, { status: number | null; response: unknown; hash: string }>(),
}))

vi.mock('@/lib/api/auth', async () => {
  const { problems } = await import('@/lib/api/problem')
  return {
    authenticate: async () => {
      if (!state.principal) throw problems.unauthenticated()
      return state.principal
    },
  }
})
vi.mock('@/lib/api/context', () => ({ createContext: () => ({ today: '2026-11-10' }) }))
vi.mock('@/lib/api/idempotency', () => ({
  hashRequest: (m: string, p: string, b: string) => `${m} ${p} ${b}`,
  beginIdempotent: async (_s: unknown, key: string, hash: string) => {
    const found = idem.store.get(key)
    if (!found) {
      idem.store.set(key, { status: null, response: null, hash })
      return { state: 'new' }
    }
    if (found.hash !== hash) return { state: 'mismatch' }
    return found.status === null
      ? { state: 'in_progress' }
      : { state: 'replay', status: found.status, response: found.response }
  },
  completeIdempotent: async (_s: unknown, key: string, status: number, response: unknown) => {
    const e = idem.store.get(key)!
    e.status = status
    e.response = response
  },
  abandonIdempotent: async (_s: unknown, key: string) => {
    idem.store.delete(key)
  },
}))

import { created, defineRoute, ok } from '@/lib/api/define'
import { resetRateLimits } from '@/lib/api/rate-limit'

let calls = 0
const route = defineRoute({
  method: 'POST',
  path: '/things/{id}',
  operationId: 'makeThing',
  summary: 'x',
  tags: ['t'],
  roles: ['teacher'],
  idempotent: true,
  params: z.object({ id: z.uuid() }),
  query: z.object({ n: z.coerce.number().int().min(1).default(1) }),
  body: z.object({ amountCents: z.number().int().positive() }),
  response: { status: 201, description: 'ok' },
  handler: async ({ body, query }) => {
    calls++
    return created({ amountCents: body.amountCents, n: query.n }, '/api/v1/things/1')
  },
})
const getRoute = defineRoute({
  method: 'GET',
  path: '/g',
  operationId: 'g',
  summary: 'x',
  tags: ['t'],
  roles: ['admin'],
  etag: true,
  response: { status: 200, description: 'ok' },
  handler: async () => ok({ a: 1 }),
})

const ID = '3c7a1c4e-2a4b-4f64-8a3e-1d6d6a1b9c11'
const call = (body: unknown, headers: Record<string, string> = {}, url = `http://x/api/v1/things/${ID}`) =>
  route.handler(
    new Request(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'idempotency-key': 'key-12345678', ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: ID }) },
  )

beforeEach(() => {
  calls = 0
  idem.store.clear()
  resetRateLimits()
  state.principal = { role: 'teacher', userId: 'u1', email: 'a@b.es', organizationId: 'o', teacherId: 't' }
})

describe('defineRoute', () => {
  it('answers 201 with Location and a request id', async () => {
    const res = await call({ amountCents: 500 })
    expect(res.status).toBe(201)
    expect(res.headers.get('location')).toBe('/api/v1/things/1')
    expect(res.headers.get('x-request-id')).toBeTruthy()
    expect(await res.json()).toEqual({ amountCents: 500, n: 1 })
  })

  it('answers 401 without a valid token, with WWW-Authenticate', async () => {
    state.principal = null
    const res = await call({ amountCents: 500 })
    expect(res.status).toBe(401)
    expect(res.headers.get('www-authenticate')).toContain('Bearer')
    expect(res.headers.get('content-type')).toContain('application/problem+json')
  })

  it('answers 403 when the role is not allowed', async () => {
    state.principal = { role: 'student', userId: 'u', email: '', organizationId: 'o', accountId: 'a' }
    expect((await call({ amountCents: 500 })).status).toBe(403)
  })

  it('answers 422 with one error per field', async () => {
    const res = await call({ amountCents: -1 })
    const body = await res.json()
    expect(res.status).toBe(422)
    expect(body.code).toBe('validation_failed')
    expect(body.errors).toEqual([expect.objectContaining({ path: 'body.amountCents' })])
    expect((await call({ amountCents: 5 }, {}, `http://x/api/v1/things/${ID}?n=0`)).status).toBe(422)
  })

  it('answers 400 for broken JSON, 415 for another content type and 413 for a huge body', async () => {
    expect((await call('{nope')).status).toBe(400)
    expect((await call('{}', { 'content-type': 'text/plain' })).status).toBe(415)
    expect((await call(JSON.stringify({ amountCents: 1, pad: 'x'.repeat(200_000) }))).status).toBe(413)
  })

  it('needs an idempotency key and replays the first answer instead of running twice', async () => {
    expect((await call({ amountCents: 500 }, { 'idempotency-key': 'short' })).status).toBe(400)
    const first = await call({ amountCents: 500 })
    const second = await call({ amountCents: 500 })
    expect(calls).toBe(1)
    expect(second.status).toBe(first.status)
    expect(second.headers.get('idempotent-replayed')).toBe('true')
    const other = await call({ amountCents: 600 })
    expect(other.status).toBe(422)
    expect((await other.json()).code).toBe('idempotency_key_reused')
  })

  it('frees the key when the request fails so it can be retried', async () => {
    expect((await call({ amountCents: -5 })).status).toBe(422)
    expect((await call({ amountCents: 5 })).status).toBe(201)
  })

  it('limits the requests per user with 429 and Retry-After', async () => {
    let last = 200
    for (let i = 0; i < 130; i++)
      last = (await call({ amountCents: 5 }, { 'idempotency-key': `key-${i}-12345678` })).status
    expect(last).toBe(429)
  })

  it('sends an ETag and answers 304 when it has not changed', async () => {
    state.principal = { role: 'admin', userId: 'u', email: '', organizationId: 'o' }
    const first = await getRoute.handler(new Request('http://x/api/v1/g'), { params: Promise.resolve({}) })
    const tag = first.headers.get('etag')!
    expect(tag).toBeTruthy()
    const again = await getRoute.handler(
      new Request('http://x/api/v1/g', { headers: { 'if-none-match': tag } }),
      { params: Promise.resolve({}) },
    )
    expect(again.status).toBe(304)
  })
})
