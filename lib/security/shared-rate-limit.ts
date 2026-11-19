import { getSupabaseService } from '@/lib/supabase/service'

export type SharedLimit = { allowed: boolean; remaining: number; resetSeconds: number }

/**
 * Counts one hit in the database, so every server instance shares the count. If the database cannot be reached the
 * hit is allowed: a limiter that is down must not lock everybody out.
 */
export async function sharedRateLimit(key: string, max: number, windowSeconds: number): Promise<SharedLimit> {
  try {
    const { data, error } = await getSupabaseService().rpc('rate_limit_hit', {
      p_key: key,
      p_max: max,
      p_window_seconds: windowSeconds,
    })
    const row = data?.[0]
    if (error || !row) throw error ?? new Error('empty answer')
    return { allowed: row.allowed, remaining: row.remaining, resetSeconds: row.reset_seconds }
  } catch (error) {
    console.error('shared rate limit unavailable', error instanceof Error ? error.message : error)
    return { allowed: true, remaining: max, resetSeconds: windowSeconds }
  }
}

/** The caller's address as the hosting platform reports it. */
export const clientAddress = (headers: Headers) =>
  headers.get('x-forwarded-for')?.split(',')[0]?.trim() || headers.get('x-real-ip') || 'local'
