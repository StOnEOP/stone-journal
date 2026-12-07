/**
 * Tiny client for the /api/settings serverless proxy. All values are JSON.
 */

export async function getCloudSetting<T>(key: string): Promise<T | null> {
  // no-store: the read URL (?key=…) differs from the write URL (/api/settings),
  // so a cached GET would never be invalidated by a POST — that stale read is a
  // prime suspect for the watchlist "reverting" to an older value on reload.
  const res = await fetch(`/api/settings?key=${encodeURIComponent(key)}`, {
    credentials: 'same-origin',
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`getCloudSetting(${key}) failed: ${res.status}`);
  }
  const body = await res.json();
  return (body.value ?? null) as T | null;
}

export async function setCloudSetting<T>(key: string, value: T): Promise<void> {
  const res = await fetch('/api/settings', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key, value }),
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(`setCloudSetting(${key}) failed: ${errBody.error ?? res.status}`);
  }
}
