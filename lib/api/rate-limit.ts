const WINDOW_MS = 60_000
const hits = new Map<string, number[]>()

export type RateLimit = { allowed: boolean; limit: number; remaining: number; resetSeconds: number }

/**
 * Sliding window per key, kept in memory. It protects each server instance; behind several instances (or serverless
 * functions) put a shared limiter in front, such as the hosting platform's firewall.
 */
export function rateLimit(key: string, limit: number, now = Date.now()): RateLimit {
  const recent = (hits.get(key) ?? []).filter((at) => now - at < WINDOW_MS)
  const allowed = recent.length < limit
  if (allowed) recent.push(now)
  hits.set(key, recent)
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (v.every((at) => now - at >= WINDOW_MS)) hits.delete(k)
  }
  const oldest = recent[0] ?? now
  return {
    allowed,
    limit,
    remaining: Math.max(0, limit - recent.length),
    resetSeconds: Math.max(1, Math.ceil((oldest + WINDOW_MS - now) / 1000)),
  }
}

export const resetRateLimits = () => hits.clear()
