/**
 * Client wrappers for /api/auth.
 * Cookie is HttpOnly so we can't read it directly — auth state is checked
 * by hitting GET /api/auth on app mount. Local mode has no password.
 */

import { LOCAL_MODE } from '@/lib/mode';

export async function checkAuth(): Promise<boolean> {
  if (LOCAL_MODE) return true;
  const res = await fetch('/api/auth', { credentials: 'same-origin' });
  return res.ok;
}

export async function login(password: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const res = await fetch('/api/auth', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  if (res.ok) return { ok: true };
  const body = await res.json().catch(() => ({}));
  return { ok: false, error: body.error ?? `HTTP ${res.status}` };
}

export async function logout(): Promise<void> {
  await fetch('/api/auth', { method: 'DELETE', credentials: 'same-origin' });
}
