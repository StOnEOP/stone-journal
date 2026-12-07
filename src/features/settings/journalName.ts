import { DEFAULT_JOURNAL_NAME } from '@/types/journal';

/** Last-known journal name, kept locally so the sign-in screen can show it before settings load. */
export const JOURNAL_NAME_KEY = 'journal-name';

export function cachedJournalName(): string {
  try { return localStorage.getItem(JOURNAL_NAME_KEY)?.trim() || DEFAULT_JOURNAL_NAME; } catch { return DEFAULT_JOURNAL_NAME; }
}

/** File-name prefix from the journal name: "PQ Journal" -> "pq-journal". */
export function fileSlug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'journal';
}
