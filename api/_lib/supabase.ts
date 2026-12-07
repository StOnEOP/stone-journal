/**
 * Supabase REST access for the API routes. The anon key stays on the server;
 * the browser only ever talks to /api/*.
 */

export interface SupabaseConfig {
  url: string;
  headers: Record<string, string>;
}

/** Null when SUPABASE_URL or SUPABASE_ANON_KEY (anon or publishable key) is missing. */
export function supabaseConfig(): SupabaseConfig | null {
  // Accept the URL as Supabase shows it in either place: the project home page
  // (https://xyz.supabase.co) or Data API settings (.../rest/v1/).
  const url = process.env.SUPABASE_URL?.trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
  const key = process.env.SUPABASE_ANON_KEY?.trim();
  if (!url || !key) return null;
  const headers: Record<string, string> = { apikey: key, 'Content-Type': 'application/json' };
  // Legacy anon keys are JWTs and go in Authorization too. New publishable
  // keys (sb_publishable_...) are not JWTs and belong in apikey only.
  if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`;
  return { url, headers };
}

/** Single-user model: every row belongs to this user id. */
export const USER_ID = 'default';

/** Message from anything thrown. */
export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
