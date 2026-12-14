const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim()
const key = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim()

export const config = {
  supabaseUrl: url?.replace(/\/+$/, ''),
  supabaseAnonKey: key,
}
/**
 * Full link to a page of this app, e.g. appUrl('/u/juan') → https://site/u/juan.
 * Includes the base path when the app lives in a subfolder (GitHub Pages: /StudyDeck/).
 */
export const appUrl = (path = '/') => location.origin + import.meta.env.BASE_URL.replace(/\/$/, '') + path

// Placeholder values from .env.example count as "not configured".
export const hasSupabase = Boolean(url && key && /^https?:\/\//.test(url) && !/your-project/i.test(url))
