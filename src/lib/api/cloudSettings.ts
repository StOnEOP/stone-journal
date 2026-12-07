/**
 * Tiny client for the /api/settings serverless proxy. All values are JSON.
 * In local mode the same keys live in browser storage instead.
 */

import { LOCAL_MODE } from '@/lib/mode';
import { getLocalSetting, setLocalSetting } from '@/lib/local/settings';

export async function getCloudSetting<T>(key: string): Promise<T | null> {
  if (LOCAL_MODE) return getLocalSetting<T>(key);
  // no-store: the read URL differs from the write URL, so a cached GET would
  // never be invalidated by a POST.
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
  if (LOCAL_MODE) return setLocalSetting(key, value);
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
