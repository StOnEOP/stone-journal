import { kvGet, kvSet } from '@/lib/local/db';

// Local mode counterpart of the user_settings table.
const PREFIX = 'setting:';

export function getLocalSetting<T>(key: string): Promise<T | null> {
  return kvGet<T>(PREFIX + key);
}

export function setLocalSetting<T>(key: string, value: T): Promise<void> {
  return kvSet(PREFIX + key, value);
}
