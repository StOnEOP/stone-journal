/**
 * Browser storage keys moved from the "kp-" prefix to "pq-". Copy anything
 * still under the old prefix once, so caches and preferences survive.
 */
export function migrateStorageKeys(): void {
  try {
    const old = Object.keys(localStorage).filter((k) => k.startsWith('kp-'));
    for (const key of old) {
      const next = `pq-${key.slice(3)}`;
      if (localStorage.getItem(next) === null) localStorage.setItem(next, localStorage.getItem(key) ?? '');
      localStorage.removeItem(key);
    }
  } catch {
    // Storage blocked (private mode): nothing to migrate.
  }
}
