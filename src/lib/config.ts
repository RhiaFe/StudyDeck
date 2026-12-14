const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim()
const key = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim()

export const config = {
  supabaseUrl: url?.replace(/\/+$/, ''),
  supabaseAnonKey: key,
}
// Placeholder values from .env.example count as "not configured".
export const hasSupabase = Boolean(url && key && /^https?:\/\//.test(url) && !/your-project/i.test(url))
