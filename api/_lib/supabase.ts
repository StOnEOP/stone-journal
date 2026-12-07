/**
 * Supabase REST access for the API routes. The anon key stays on the server;
 * the browser only ever talks to /api/*.
 */

export interface SupabaseConfig {
  url: string;
  headers: Record<string, string>;
}

/** Null when SUPABASE_URL or SUPABASE_ANON_KEY is missing. */
export function supabaseConfig(): SupabaseConfig | null {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return {
    url,
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
  };
}

/** Single-user model: every row belongs to this user id. */
export const USER_ID = 'default';

/** Message from anything thrown. */
export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
