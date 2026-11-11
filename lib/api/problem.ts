export type FieldError = { path: string; message: string }

const TITLES: Record<number, string> = {
  400: 'Petición incorrecta',
  401: 'No autenticado',
  403: 'Acceso denegado',
  404: 'No encontrado',
  405: 'Método no permitido',
  409: 'Conflicto',
  412: 'Precondición fallida',
  413: 'Cuerpo demasiado grande',
  415: 'Tipo de contenido no admitido',
  422: 'Datos no válidos',
  428: 'Precondición necesaria',
  429: 'Demasiadas peticiones',
  500: 'Error del servidor',
}

/** An error with the shape of RFC 9457 (application/problem+json). `code` is stable and meant for programs. */
export class ApiProblem extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    /** Human readable explanation, in Spanish. */
    readonly detail: string,
    readonly extra: { errors?: FieldError[]; headers?: Record<string, string>; [key: string]: unknown } = {},
  ) {
    super(detail)
  }
}

export const problems = {
  unauthenticated: () =>
    new ApiProblem(401, 'unauthenticated', 'Inicia sesión para continuar.', {
      headers: { 'WWW-Authenticate': 'Bearer realm="aprendepadel"' },
    }),
  forbidden: (detail = 'No tienes permiso para hacer esto.') => new ApiProblem(403, 'forbidden', detail),
  notFound: (detail = 'No encontramos lo que buscas.', code = 'not_found') =>
    new ApiProblem(404, code, detail),
  conflict: (code: string, detail: string, extra?: ApiProblem['extra']) =>
    new ApiProblem(409, code, detail, extra),
  validation: (errors: FieldError[], detail = 'Los datos enviados no son válidos.') =>
    new ApiProblem(422, 'validation_failed', detail, { errors }),
  internal: () => new ApiProblem(500, 'internal_error', 'Ha ocurrido un error. Inténtalo de nuevo.'),
}

export function problemBody(problem: ApiProblem, requestId: string) {
  const { headers: _headers, ...extra } = problem.extra
  return {
    type: `urn:aprendepadel:error:${problem.code}`,
    title: TITLES[problem.status] ?? 'Error',
    status: problem.status,
    code: problem.code,
    detail: problem.detail,
    ...extra,
    requestId,
  }
}

export function problemResponse(
  problem: ApiProblem,
  requestId: string,
  headers: Record<string, string> = {},
) {
  return new Response(JSON.stringify(problemBody(problem, requestId)), {
    status: problem.status,
    headers: {
      'Content-Type': 'application/problem+json; charset=utf-8',
      'Cache-Control': 'private, no-store',
      'X-Request-Id': requestId,
      ...problem.extra.headers,
      ...headers,
    },
  })
}

/** Maps the result of a domain action that failed to a problem. */
export function fromAction(failure: { status: number; error: string; code?: string }) {
  const defaults: Record<number, string> = {
    400: 'invalid_request',
    403: 'forbidden',
    404: 'not_found',
    409: 'conflict',
  }
  return new ApiProblem(failure.status, failure.code ?? defaults[failure.status] ?? 'error', failure.error)
}
