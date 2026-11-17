import { z } from 'zod'
import { ApiProblem } from '@/lib/api/problem'

export const pageQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(25).describe('Resultados por página (1 a 100).'),
  cursor: z.string().max(200).optional().describe('Cursor opaco devuelto en `meta.nextCursor`.'),
})

export type Page<T> = { data: T[]; meta: { limit: number; count: number; nextCursor: string | null } }

const encode = (key: string) => Buffer.from(key, 'utf8').toString('base64url')
const decode = (cursor: string) => Buffer.from(cursor, 'base64url').toString('utf8')

/**
 * Cursor pagination over items already sorted by a unique, increasing key. The cursor carries the key of the last item,
 * so pages stay stable when rows are added or removed between requests.
 */
export function paginate<T>(
  items: readonly T[],
  query: { limit: number; cursor?: string },
  key: (item: T) => string,
  order: 'asc' | 'desc' = 'asc',
): Page<T> {
  let start = 0
  if (query.cursor) {
    let after: string
    try {
      after = decode(query.cursor)
    } catch {
      throw new ApiProblem(422, 'invalid_cursor', 'El cursor no es válido.')
    }
    start = items.findIndex((item) => (order === 'asc' ? key(item) > after : key(item) < after))
    if (start === -1) start = items.length
  }
  const data = items.slice(start, start + query.limit)
  const last = data.at(-1)
  const more = start + query.limit < items.length
  return {
    data,
    meta: { limit: query.limit, count: data.length, nextCursor: more && last ? encode(key(last)) : null },
  }
}
