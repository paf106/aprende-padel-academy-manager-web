import { buildOpenApi } from '@/lib/api/openapi'
import { routes } from '@/lib/api/v1'

/** The OpenAPI document, generated from the same schemas that validate the requests. */
export function GET() {
  return Response.json(buildOpenApi(routes), { headers: { 'Cache-Control': 'public, max-age=300' } })
}
