import 'server-only'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { requireEnv } from '@/lib/core/env'
import type { Database } from '@/lib/supabase/database.types'

let client: SupabaseClient<Database> | null = null

/**
 * Client with the service role: it bypasses row level security, so it is only for server code that has already
 * checked who is asking (the mobile API). Every query must be scoped to the organization of that user.
 */
export function getSupabaseService() {
  if (client) return client
  client = createClient<Database>(requireEnv('NEXT_PUBLIC_SUPABASE_URL'), requireEnv('SUPABASE_SECRET_KEY'), {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  return client
}
