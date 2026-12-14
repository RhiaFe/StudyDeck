import type { SupabaseClient } from '@supabase/supabase-js'
import { config, hasSupabase } from './config'

let client: Promise<SupabaseClient> | null = null

/** Shared Supabase client, loaded on demand so offline mode never downloads it. */
export function getClient(): Promise<SupabaseClient> | null {
  if (!hasSupabase) return null
  client ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(config.supabaseUrl!, config.supabaseAnonKey!, { auth: { persistSession: true, autoRefreshToken: true } }),
  )
  return client
}
