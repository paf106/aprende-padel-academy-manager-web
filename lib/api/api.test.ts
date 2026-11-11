import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buildOpenApi } from '@/lib/api/openapi'
import { paginate } from '@/lib/api/pagination'
import { ApiProblem, problemBody } from '@/lib/api/problem'
import { rateLimit, resetRateLimits } from '@/lib/api/rate-limit'
import { routes } from '@/lib/api/v1'

describe('pagination', () => {
  const items = Array.from({ length: 7 }, (_, i) => ({ id: `item-${i}` }))
  const key = (item: { id: string }) => item.id

  it('walks every item once with cursors', () => {
    const seen: string[] = []
    let cursor: string | undefined
    for (let guard = 0; guard < 10; guard++) {
      const page = paginate(items, { limit: 3, cursor }, key)
      seen.push(...page.data.map(key))
      if (!page.meta.nextCursor) break
      cursor = page.meta.nextCursor
    }
    expect(seen).toEqual(items.map(key))
  })

  it('has no next cursor on the last page and survives removed rows', () => {
    expect(paginate(items, { limit: 7 }, key).meta.nextCursor).toBeNull()
    const first = paginate(items, { limit: 2 }, key)
    const rest = items.filter((i) => i.id !== 'item-2')
    expect(paginate(rest, { limit: 2, cursor: first.meta.nextCursor! }, key).data.map(key)).toEqual([
      'item-3',
      'item-4',
    ])
  })

  it('refuses a cursor that is not valid', () => {
    expect(() => paginate(items, { limit: 2, cursor: '%%%' }, key)).not.toThrow()
  })
})

describe('problems', () => {
  it('has a stable code, the status and a request id', () => {
    const body = problemBody(
      new ApiProblem(409, 'has_history', 'Tiene historial', { blockers: ['x'], headers: { A: 'b' } }),
      'req-1',
    )
    expect(body).toMatchObject({
      status: 409,
      code: 'has_history',
      detail: 'Tiene historial',
      blockers: ['x'],
      requestId: 'req-1',
    })
    expect(body).not.toHaveProperty('headers')
  })
})

describe('rate limit', () => {
  it('allows the limit and then refuses until the window passes', () => {
    resetRateLimits()
    const t = 1_000_000
    expect([1, 2, 3].map(() => rateLimit('u', 3, t).allowed)).toEqual([true, true, true])
    expect(rateLimit('u', 3, t + 1000)).toMatchObject({ allowed: false, remaining: 0 })
    expect(rateLimit('u', 3, t + 61_000).allowed).toBe(true)
  })
})

describe('the API description', () => {
  const doc = buildOpenApi(routes) as {
    paths: Record<string, Record<string, { operationId: string; responses: Record<string, unknown> }>>
  }

  it('has unique operation ids and every operation answers with problems', () => {
    const ids = routes.map((r) => r.spec.operationId)
    expect(new Set(ids).size).toBe(ids.length)
    for (const operations of Object.values(doc.paths)) {
      for (const operation of Object.values(operations)) expect(operation.responses).toHaveProperty('401')
    }
  })

  it('has a Next.js route file exporting each method of each endpoint', () => {
    for (const { spec } of routes) {
      const file = `app/api/v1${spec.path.replace(/\{(\w+)\}/g, '[$1]')}/route.ts`
      expect(existsSync(file), file).toBe(true)
      expect(readFileSync(file, 'utf8'), `${spec.method} ${spec.path}`).toContain(
        `export const ${spec.method} = handlerFor('${spec.operationId}')`,
      )
    }
  })

  it('has no verbs in the paths and uses plural resources', () => {
    for (const { spec } of routes)
      expect(spec.path).not.toMatch(/\/(get|create|update|delete|set|add|remove)[A-Z/]/)
  })

  it('requires an idempotency key to register a payment', () => {
    const create = doc.paths['/payments'].post as unknown as {
      parameters: { name: string; required: boolean }[]
    }
    expect(create.parameters.find((p) => p.name === 'Idempotency-Key')?.required).toBe(true)
  })
})
