import { createHash } from 'node:crypto'
import type { Json } from '@/lib/supabase/database.types'
import { getSupabaseService } from '@/lib/supabase/service'

export const hashRequest = (method: string, path: string, body: string) =>
  createHash('sha256').update(`${method}\n${path}\n${body}`).digest('hex')

type Scope = { organizationId: string; userId: string }

export type IdempotencyState =
  | { state: 'new' }
  | { state: 'replay'; status: number; response: unknown }
  | { state: 'in_progress' }
  | { state: 'mismatch' }

const table = () => getSupabaseService().schema('core').from('idempotency_keys')

/** Reserves the key. A retry with the same key and the same request gets the stored answer instead of running again. */
export async function beginIdempotent(
  scope: Scope,
  key: string,
  requestHash: string,
): Promise<IdempotencyState> {
  const insert = await table().insert({
    organization_id: scope.organizationId,
    user_id: scope.userId,
    key,
    request_hash: requestHash,
  })
  if (!insert.error) {
    if (Math.random() < 0.02) {
      void table()
        .delete()
        .lt('created_at', new Date(Date.now() - 24 * 3600 * 1000).toISOString())
    }
    return { state: 'new' }
  }
  if (insert.error.code !== '23505') throw insert.error
  const { data, error } = await table()
    .select('request_hash, status, response')
    .eq('organization_id', scope.organizationId)
    .eq('user_id', scope.userId)
    .eq('key', key)
    .single()
  if (error) throw error
  if (data.request_hash !== requestHash) return { state: 'mismatch' }
  if (data.status === null) return { state: 'in_progress' }
  return { state: 'replay', status: data.status, response: data.response }
}

export async function completeIdempotent(scope: Scope, key: string, status: number, response: unknown) {
  await table()
    .update({ status, response: response as Json })
    .eq('organization_id', scope.organizationId)
    .eq('user_id', scope.userId)
    .eq('key', key)
}

/** The request failed: free the key so the client can retry. */
export async function abandonIdempotent(scope: Scope, key: string) {
  await table()
    .delete()
    .eq('organization_id', scope.organizationId)
    .eq('user_id', scope.userId)
    .eq('key', key)
}
