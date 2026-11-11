import { z } from 'zod'
import type { DefinedRoute } from '@/lib/api/define'

type JsonSchema = Record<string, unknown>

const toSchema = (schema: z.ZodType, io: 'input' | 'output' = 'output'): JsonSchema => {
  const { $schema: _ignored, ...rest } = z.toJSONSchema(schema, { io, unrepresentable: 'any' }) as JsonSchema
  return rest
}

function parameters(schema: z.ZodType | undefined, where: 'path' | 'query') {
  if (!schema) return []
  const json = toSchema(schema, 'input') as { properties?: Record<string, JsonSchema>; required?: string[] }
  return Object.entries(json.properties ?? {}).map(([name, property]) => {
    const { description, ...rest } = property as { description?: string }
    return {
      name,
      in: where,
      required: where === 'path' || (json.required ?? []).includes(name),
      ...(description ? { description } : {}),
      schema: rest,
    }
  })
}

const problemSchema = {
  type: 'object',
  required: ['type', 'title', 'status', 'code', 'detail', 'requestId'],
  properties: {
    type: { type: 'string', example: 'urn:aprendepadel:error:validation_failed' },
    title: { type: 'string' },
    status: { type: 'integer' },
    code: { type: 'string', description: 'Código estable pensado para programas.' },
    detail: { type: 'string', description: 'Explicación en español pensada para personas.' },
    errors: {
      type: 'array',
      description: 'En errores de validación (422): un elemento por campo.',
      items: { type: 'object', properties: { path: { type: 'string' }, message: { type: 'string' } } },
    },
    blockers: {
      type: 'array',
      items: { type: 'string' },
      description: 'En 409 `has_history`: por qué no se puede eliminar.',
    },
    requestId: { type: 'string' },
  },
}

const problemResponse = (description: string) => ({
  description,
  content: { 'application/problem+json': { schema: { $ref: '#/components/schemas/Problem' } } },
})

export function buildOpenApi(routes: readonly DefinedRoute[], serverUrl = '/api/v1') {
  const paths: Record<string, Record<string, unknown>> = {}
  for (const { spec } of routes) {
    const noBodyStatus = spec.response.status === 204
    const responses: Record<string, unknown> = {
      [String(spec.response.status)]: {
        description: spec.response.description,
        ...(noBodyStatus || !spec.response.schema
          ? {}
          : { content: { 'application/json': { schema: toSchema(spec.response.schema) } } }),
        headers: {
          'X-Request-Id': {
            schema: { type: 'string' },
            description: 'Identificador de la petición, para soporte.',
          },
          ...(spec.response.status === 201
            ? { Location: { schema: { type: 'string' }, description: 'URL del recurso creado.' } }
            : {}),
          ...(spec.etag
            ? {
                ETag: {
                  schema: { type: 'string' },
                  description: 'Versión del recurso, para `If-None-Match` y `If-Match`.',
                },
              }
            : {}),
        },
      },
      '401': problemResponse('Falta el token, no es válido o ha caducado.'),
      '403': problemResponse('Tu rol no puede hacer esto.'),
      '429': problemResponse('Demasiadas peticiones. Mira `Retry-After`.'),
      '500': problemResponse('Error del servidor.'),
    }
    if (spec.params) responses['404'] = problemResponse('No existe, o no tienes acceso a ello.')
    if (spec.params || spec.query || spec.body)
      responses['422'] = problemResponse('Los datos no son válidos; `errors` indica cada campo.')
    if (spec.body) responses['400'] = problemResponse('El cuerpo no es un JSON válido.')
    if (spec.method !== 'GET')
      responses['409'] = problemResponse('Conflicto con el estado actual del recurso.')
    if (spec.current) responses['412'] = problemResponse('`If-Match` no coincide: el recurso ha cambiado.')
    if (spec.etag) responses['304'] = { description: 'Sin cambios (`If-None-Match` coincide).' }

    const headerParameters = [
      ...(spec.idempotent
        ? [
            {
              name: 'Idempotency-Key',
              in: 'header',
              required: true,
              description:
                'Clave única (8 a 128 caracteres) por operación. Un reintento con la misma clave devuelve el primer resultado.',
              schema: { type: 'string', minLength: 8, maxLength: 128 },
            },
          ]
        : []),
      ...(spec.current
        ? [
            {
              name: 'If-Match',
              in: 'header',
              required: false,
              description: '`ETag` leído antes de modificar.',
              schema: { type: 'string' },
            },
          ]
        : []),
    ]

    const operation = {
      operationId: spec.operationId,
      summary: spec.summary,
      description: [spec.description, `Roles: ${spec.roles.join(', ')}.`].filter(Boolean).join('\n\n'),
      tags: spec.tags,
      security: [{ bearerAuth: [] }],
      parameters: [
        ...parameters(spec.params, 'path'),
        ...parameters(spec.query, 'query'),
        ...headerParameters,
      ],
      ...(spec.body
        ? {
            requestBody: {
              required: true,
              content: { 'application/json': { schema: toSchema(spec.body, 'input') } },
            },
          }
        : {}),
      responses,
    }
    paths[spec.path] = { ...paths[spec.path], [spec.method.toLowerCase()]: operation }
  }

  return {
    openapi: '3.1.0',
    info: {
      title: 'AprendePadel API',
      version: '1.0.0',
      description: [
        'API para gestionar una academia de pádel: clases, asistencia, pagos y liquidaciones, y los datos de la academia.',
        '',
        '**Autenticación.** `Authorization: Bearer <access token de Supabase>`. El rol (administrador, profesor o alumno) viaja en el token y limita qué se puede ver y hacer.',
        '',
        '**Convenciones.** JSON en camelCase. Importes en céntimos de euro (`amountCents`). Fechas `AAAA-MM-DD`, meses `AAAA-MM` y horas `HH:MM` en la hora de la sede (Europe/Madrid). Listas con paginación por cursor: `{ data, meta: { nextCursor } }`.',
        '',
        '**Errores.** `application/problem+json` (RFC 9457) con `code` estable, `detail` en español, `errors[]` por campo y `requestId`.',
        '',
        '**Límites.** Las respuestas llevan `RateLimit-Limit/Remaining/Reset`; al pasarse, `429` con `Retry-After`. Las lecturas de recursos llevan `ETag` y admiten `If-None-Match`; las modificaciones admiten `If-Match`.',
        '',
        '**Datos disponibles.** Solo los últimos 14 meses; un mes anterior responde `422 month_out_of_range`.',
      ].join('\n'),
    },
    servers: [{ url: serverUrl }],
    tags: [...new Set(routes.flatMap((r) => r.spec.tags))].map((name) => ({ name })),
    paths,
    components: {
      securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
      schemas: { Problem: problemSchema },
    },
  }
}
