import { createHash, randomUUID } from 'node:crypto'
import { z } from 'zod'
import { authenticate } from '@/lib/api/auth'
import { corsHeaders } from '@/lib/api/cors'
import { createContext, type ApiContext } from '@/lib/api/context'
import { abandonIdempotent, beginIdempotent, completeIdempotent, hashRequest } from '@/lib/api/idempotency'
import { ApiProblem, problemResponse, problems, type FieldError } from '@/lib/api/problem'
import { rateLimit } from '@/lib/api/rate-limit'
import { clientAddress, sharedRateLimit } from '@/lib/security/shared-rate-limit'
import type { ApiRole } from '@/lib/services/types'

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
type Infer<T> = T extends z.ZodType ? z.output<T> : undefined

export type Output = { status?: number; body?: unknown; headers?: Record<string, string> }

export type Args<P, Q, B> = {
  ctx: ApiContext
  request: Request
  requestId: string
  params: Infer<P>
  query: Infer<Q>
  body: Infer<B>
}

export type RouteSpec<
  P extends z.ZodType | undefined,
  Q extends z.ZodType | undefined,
  B extends z.ZodType | undefined,
> = {
  method: Method
  /** OpenAPI style path under /api/v1, for example `/classes/{id}`. */
  path: string
  operationId: string
  summary: string
  description?: string
  tags: string[]
  roles: readonly ApiRole[]
  params?: P
  query?: Q
  body?: B
  /** What a success answers: the status and, for documentation, the shape of the body. */
  response: { status: 200 | 201 | 204; schema?: z.ZodType; description: string }
  /** Retrying with the same `Idempotency-Key` returns the first answer instead of repeating the change. Required. */
  idempotent?: boolean
  /** Representation compared with `If-Match`; when the client sends the header and it is stale the answer is 412. */
  current?: (args: Args<P, Q, B>) => Promise<unknown>
  /** Answers with an `ETag` and honours `If-None-Match` (304). */
  etag?: boolean
  handler: (args: Args<P, Q, B>) => Promise<Output>
}

export type DefinedRoute = {
  spec: RouteSpec<z.ZodType | undefined, z.ZodType | undefined, z.ZodType | undefined>
  handler: (request: Request, context: { params: Promise<Record<string, string>> }) => Promise<Response>
}

const MAX_BODY_BYTES = 100_000
const RATE_LIMIT = Number(process.env.API_RATE_LIMIT_PER_MINUTE ?? 120)
const ANONYMOUS_RATE_LIMIT = 20

const etagOf = (body: unknown) =>
  `"${createHash('sha256').update(JSON.stringify(body)).digest('base64url').slice(0, 27)}"`

function fieldErrors(error: z.ZodError): FieldError[] {
  return error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message }))
}

function parse<T extends z.ZodType | undefined>(schema: T, value: unknown, where: string) {
  if (!schema) return undefined as Infer<T>
  const result = schema.safeParse(value)
  if (!result.success) {
    throw problems.validation(
      fieldErrors(result.error).map((e) => ({ ...e, path: e.path ? `${where}.${e.path}` : where })),
    )
  }
  return result.data as Infer<T>
}

async function readBody(request: Request) {
  const type = request.headers.get('content-type') ?? ''
  if (!/^application\/json\b/i.test(type)) {
    throw new ApiProblem(415, 'unsupported_media_type', 'El cuerpo debe enviarse como application/json.')
  }
  const length = Number(request.headers.get('content-length') ?? 0)
  if (length > MAX_BODY_BYTES)
    throw new ApiProblem(413, 'payload_too_large', 'El cuerpo de la petición es demasiado grande.')
  const text = await request.text()
  if (text.length > MAX_BODY_BYTES)
    throw new ApiProblem(413, 'payload_too_large', 'El cuerpo de la petición es demasiado grande.')
  try {
    return { text, json: JSON.parse(text) as unknown }
  } catch {
    throw new ApiProblem(400, 'invalid_json', 'El cuerpo no es un JSON válido.')
  }
}

/**
 * Builds a route handler with everything an external API needs: request ids, rate limiting, authentication and roles,
 * validation of path, query and body, idempotency, conditional requests (ETag) and errors as problem+json.
 */
export function defineRoute<
  P extends z.ZodType | undefined = undefined,
  Q extends z.ZodType | undefined = undefined,
  B extends z.ZodType | undefined = undefined,
>(spec: RouteSpec<P, Q, B>): DefinedRoute {
  const run: DefinedRoute['handler'] = async (request, context) => {
    const requestId = request.headers.get('x-request-id')?.match(/^[\w.-]{8,64}$/)?.[0] ?? randomUUID()
    const headers: Record<string, string> = { 'X-Request-Id': requestId }
    try {
      const principal = await authenticate(request).catch(async (error) => {
        // Only failed authentications count: a signed-in user must never get a 429 where an expired token needs a 401.
        const anonymous = rateLimit(`ip:${clientAddress(request.headers)}`, ANONYMOUS_RATE_LIMIT)
        if (!anonymous.allowed) throw tooMany(anonymous)
        // Failed authentications are also counted across instances, which the in-memory count cannot do.
        const shared = await sharedRateLimit(
          `api-auth:${clientAddress(request.headers)}`,
          ANONYMOUS_RATE_LIMIT,
          60,
        )
        if (!shared.allowed) throw tooMany({ resetSeconds: shared.resetSeconds })
        throw error
      })
      const limit = rateLimit(`user:${principal.userId}`, RATE_LIMIT)
      Object.assign(headers, {
        'RateLimit-Limit': String(limit.limit),
        'RateLimit-Remaining': String(limit.remaining),
        'RateLimit-Reset': String(limit.resetSeconds),
      })
      if (!limit.allowed) throw tooMany(limit)
      if (!spec.roles.includes(principal.role)) throw problems.forbidden()

      const url = new URL(request.url)
      const params = parse(spec.params, await context.params, 'path')
      const query = parse(spec.query, Object.fromEntries(url.searchParams), 'query')
      let body: Infer<B> = undefined as Infer<B>
      let rawBody = ''
      if (spec.body) {
        const read = await readBody(request)
        rawBody = read.text
        body = parse(spec.body, read.json, 'body')
      }

      const args: Args<P, Q, B> = {
        ctx: createContext(principal, { shareRead: spec.method === 'GET' }),
        request,
        requestId,
        params,
        query,
        body,
      } as Args<P, Q, B>

      const scope = { organizationId: principal.organizationId, userId: principal.userId }
      const key = request.headers.get('idempotency-key')
      if (spec.idempotent) {
        if (!key || key.length < 8 || key.length > 128) {
          throw new ApiProblem(
            400,
            'idempotency_key_required',
            'Envía una cabecera Idempotency-Key única (8 a 128 caracteres).',
          )
        }
        const state = await beginIdempotent(scope, key, hashRequest(spec.method, url.pathname, rawBody))
        if (state.state === 'replay') {
          return new Response(state.response === null ? null : JSON.stringify(state.response), {
            status: state.status,
            headers: {
              ...headers,
              'Content-Type': 'application/json; charset=utf-8',
              'Cache-Control': 'private, no-store',
              'Idempotent-Replayed': 'true',
            },
          })
        }
        if (state.state === 'in_progress')
          throw problems.conflict('request_in_progress', 'Esta petición ya se está procesando.')
        if (state.state === 'mismatch') {
          throw new ApiProblem(
            422,
            'idempotency_key_reused',
            'Esa Idempotency-Key ya se usó con una petición distinta.',
          )
        }
      }

      try {
        const ifMatch = request.headers.get('if-match')
        if (ifMatch && spec.current && ifMatch !== '*') {
          const current = await spec.current(args)
          if (current !== null && current !== undefined && etagOf(current) !== ifMatch) {
            throw new ApiProblem(
              412,
              'precondition_failed',
              'El recurso ha cambiado desde que lo leíste. Vuelve a cargarlo.',
            )
          }
        }

        const output = await spec.handler(args)
        const status = output.status ?? spec.response.status
        const extra = output.headers ?? {}
        if (spec.etag && status === 200) {
          const tag = etagOf(output.body)
          if (request.headers.get('if-none-match') === tag) {
            return new Response(null, {
              status: 304,
              headers: { ...headers, ...extra, ETag: tag, 'Cache-Control': 'private, no-cache' },
            })
          }
          extra.ETag = tag
        }
        if (spec.idempotent && key) await completeIdempotent(scope, key, status, output.body ?? null)
        return new Response(
          status === 204 || output.body === undefined ? null : JSON.stringify(output.body),
          {
            status,
            headers: {
              ...headers,
              ...extra,
              ...(status === 204 ? {} : { 'Content-Type': 'application/json; charset=utf-8' }),
              'Cache-Control': extra.ETag ? 'private, no-cache' : 'private, no-store',
            },
          },
        )
      } catch (error) {
        if (spec.idempotent && key) await abandonIdempotent(scope, key).catch(() => undefined)
        throw error
      }
    } catch (error) {
      if (error instanceof ApiProblem) return problemResponse(error, requestId, headers)
      console.error('api failed', { requestId, path: new URL(request.url).pathname, error })
      return problemResponse(problems.internal(), requestId, headers)
    }
  }
  const handler: DefinedRoute['handler'] = async (request, context) => {
    const response = await run(request, context)
    for (const [name, value] of Object.entries(corsHeaders(request))) response.headers.set(name, value)
    return response
  }
  return { spec: spec as unknown as DefinedRoute['spec'], handler }
}

function tooMany(limit: { resetSeconds: number }) {
  return new ApiProblem(429, 'rate_limited', 'Has hecho demasiadas peticiones. Espera un momento.', {
    headers: { 'Retry-After': String(limit.resetSeconds) },
  })
}

/** Responses for the common cases. */
export const ok = (body: unknown, headers?: Record<string, string>): Output => ({
  status: 200,
  body,
  headers,
})
export const created = (body: unknown, location: string): Output => ({
  status: 201,
  body,
  headers: { Location: location },
})
export const noContent = (): Output => ({ status: 204 })
