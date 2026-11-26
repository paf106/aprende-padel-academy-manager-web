import { createHash } from 'node:crypto'
import { dbError } from '@/lib/core/db-error'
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

/** A request that has been running longer than this crashed: its key is given to the retry instead of blocking it. */
export const IN_PROGRESS_MS = 60_000

const reserve = (scope: Scope, key: string, requestHash: string) =>
  table().insert({
    organization_id: scope.organizationId,
    user_id: scope.userId,
    key,
    request_hash: requestHash,
  })

/** Reserves the key. A retry with the same key and the same request gets the stored answer instead of running again. */
export async function beginIdempotent(
  scope: Scope,
  key: string,
  requestHash: string,
  now = Date.now(),
): Promise<IdempotencyState> {
  const insert = await reserve(scope, key, requestHash)
  if (!insert.error) {
    if (Math.random() < 0.02) {
      void table()
        .delete()
        .lt('created_at', new Date(now - 24 * 3600 * 1000).toISOString())
    }
    return { state: 'new' }
  }
  if (insert.error.code !== '23505') throw dbError('reserve an idempotency key', insert.error)
  const { data, error } = await table()
    .select('request_hash, status, response, created_at')
    .eq('organization_id', scope.organizationId)
    .eq('user_id', scope.userId)
    .eq('key', key)
    .single()
  if (error) throw dbError('read an idempotency key', error)
  if (data.request_hash !== requestHash) return { state: 'mismatch' }
  if (data.status !== null) return { state: 'replay', status: data.status, response: data.response }
  if (now - new Date(data.created_at).getTime() < IN_PROGRESS_MS) return { state: 'in_progress' }

  // The first attempt never finished (the instance crashed, or the answer could not be stored): take the key over.
  const freed = await table()
    .delete()
    .eq('organization_id', scope.organizationId)
    .eq('user_id', scope.userId)
    .eq('key', key)
    .is('status', null)
    .lt('created_at', new Date(now - IN_PROGRESS_MS).toISOString())
  if (freed.error) throw dbError('free a stale idempotency key', freed.error)
  const again = await reserve(scope, key, requestHash)
  if (!again.error) return { state: 'new' }
  if (again.error.code === '23505') return { state: 'in_progress' }
  throw dbError('reserve an idempotency key', again.error)
}

/** Stores the answer. A failure is logged: the retry will find the key still in progress and take it over later. */
export async function completeIdempotent(scope: Scope, key: string, status: number, response: unknown) {
  const { error } = await table()
    .update({ status, response: response as Json })
    .eq('organization_id', scope.organizationId)
    .eq('user_id', scope.userId)
    .eq('key', key)
  if (error) console.error('idempotency answer not stored', { key, code: error.code, message: error.message })
}

/** The request failed: free the key so the client can retry. */
export async function abandonIdempotent(scope: Scope, key: string) {
  const { error } = await table()
    .delete()
    .eq('organization_id', scope.organizationId)
    .eq('user_id', scope.userId)
    .eq('key', key)
  if (error) console.error('idempotency key not freed', { key, code: error.code, message: error.message })
}
