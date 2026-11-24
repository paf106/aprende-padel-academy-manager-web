import 'server-only'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase/database.types'

let client: SupabaseClient<Database> | null = null

/**
 * Client with the service role: it bypasses row level security, so it is only for server code that has already
 * checked who is asking (the mobile API). Every query must be scoped to the organization of that user.
 */
export function getSupabaseService() {
  if (client) return client
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SECRET_KEY
  if (!url || !key) throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY')
  client = createClient<Database>(url, key, { auth: { autoRefreshToken: false, persistSession: false } })
  return client
}
