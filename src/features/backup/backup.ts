import type { Trade } from '@/types/journal';
import { createTrade, listTrades } from '@/lib/api/trades';
import { getCloudSetting, setCloudSetting } from '@/lib/api/cloudSettings';
import { LOCAL_MODE } from '@/lib/mode';

// A backup is one JSON file with every trade and every journal setting. It
// works the same in both modes, so it is also how you move from local to synced.
// Restoring only adds: trades already in the journal (same id) are skipped and
// nothing is ever deleted.

export const BACKUP_APP = 'pq-journal';
export const BACKUP_VERSION = 1;

/** Journal settings in a backup, with the browser-storage mirror each one keeps. */
export const BACKUP_SETTINGS = [
  { key: 'journal-config-v2', mirror: 'pq-journal-config-v2', label: 'name and accounts' },
  { key: 'journal-payouts', mirror: 'pq-journal-payouts-v1', label: 'deposits and withdrawals' },
  { key: 'journal-demons', mirror: 'pq-journal-demons-v1', label: 'demon finder' },
  { key: 'journal-prop', mirror: 'pq-journal-prop-v1', label: 'prop firms' },
] as const;

const LAST_BACKUP_KEY = 'pq-last-backup';

export interface Backup {
  app: typeof BACKUP_APP;
  version: number;
  exportedAt: string;
  source: 'local' | 'synced';
  trades: Trade[];
  settings: Record<string, unknown>;
}

/** user_id is a server detail, not part of the trade. */
function withoutServerFields(t: Trade): Trade {
  const copy = { ...t } as Trade & { user_id?: unknown };
  delete copy.user_id;
  return copy;
}

export async function buildBackup(): Promise<Backup> {
  const [trades, ...values] = await Promise.all([
    listTrades(),
    ...BACKUP_SETTINGS.map((s) => getCloudSetting<unknown>(s.key)),
  ]);
  const settings: Record<string, unknown> = {};
  BACKUP_SETTINGS.forEach((s, i) => { if (values[i] != null) settings[s.key] = values[i]; });
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    source: LOCAL_MODE ? 'local' : 'synced',
    trades: trades.map(withoutServerFields),
    settings,
  };
}

export function backupFilename(date = new Date()): string {
  const d = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  return `pq-journal-backup-${d}.json`;
}

export function markBackedUp(): void {
  try { localStorage.setItem(LAST_BACKUP_KEY, new Date().toISOString()); } catch { /* blocked */ }
}

export function lastBackupAt(): string | null {
  try { return localStorage.getItem(LAST_BACKUP_KEY); } catch { return null; }
}

/** Parse and check a backup file. Throws a message fit to show the user. */
export function parseBackup(text: string): Backup {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new Error('This file is not a PQ Journal backup (not valid JSON).'); }
  const b = raw as Partial<Backup>;
  if (!b || b.app !== BACKUP_APP || !Array.isArray(b.trades) || typeof b.settings !== 'object' || b.settings == null) {
    throw new Error('This file is not a PQ Journal backup.');
  }
  if (typeof b.version !== 'number' || b.version > BACKUP_VERSION) {
    throw new Error('This backup was made by a newer version of PQ Journal. Update your copy first.');
  }
  const bad = b.trades.find((t) => !t || typeof t.id !== 'string' || typeof t.trade_date !== 'string' || typeof t.account !== 'string');
  if (bad) throw new Error('This backup has a damaged trade in it, so nothing was restored.');
  return b as Backup;
}

export interface RestorePlan {
  newTrades: Trade[];
  alreadyHere: number;
  /** Settings in the backup, and whether this journal already has its own. */
  settings: Array<{ key: string; label: string; journalHasOwn: boolean }>;
}

function hasContent(v: unknown): boolean {
  if (v == null) return false;
  if (Array.isArray(v)) return v.length > 0;
  if (typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if (Array.isArray(o.accounts)) return o.accounts.length > 0 || (Array.isArray(o.txns) && o.txns.length > 0);
    if (o.counts && typeof o.counts === 'object') return Object.values(o.counts as Record<string, number>).some((n) => n > 0);
  }
  return true;
}

export async function planRestore(b: Backup): Promise<RestorePlan> {
  const [current, ...values] = await Promise.all([
    listTrades(),
    ...BACKUP_SETTINGS.map((s) => getCloudSetting<unknown>(s.key).catch(() => null)),
  ]);
  const ids = new Set(current.map((t) => t.id));
  const newTrades = b.trades.filter((t) => !ids.has(t.id));
  return {
    newTrades,
    alreadyHere: b.trades.length - newTrades.length,
    settings: BACKUP_SETTINGS
      .filter((s) => hasContent(b.settings[s.key]))
      .map((s) => ({ key: s.key, label: s.label, journalHasOwn: hasContent(values[BACKUP_SETTINGS.indexOf(s)]) })),
  };
}

/**
 * Add the backup's new trades, and its settings where this journal has none
 * (or all of them when `replaceSettings`). Returns trades added.
 */
export async function applyRestore(b: Backup, plan: RestorePlan, replaceSettings: boolean): Promise<number> {
  let added = 0;
  // Oldest first, so trades on the same day keep their order (newest is created last).
  for (const t of [...plan.newTrades].reverse()) {
    const draft = { ...t };
    delete draft.created_at;
    delete draft.updated_at;
    // Sequential: keeps that order and stops at the first failure.
    await createTrade(draft);
    added++;
  }
  for (const s of plan.settings) {
    if (s.journalHasOwn && !replaceSettings) continue;
    await setCloudSetting(s.key, b.settings[s.key]);
    // Drop this browser's cached copy so the restored value is read on reload.
    const mirror = BACKUP_SETTINGS.find((x) => x.key === s.key)?.mirror;
    try { if (mirror) localStorage.removeItem(mirror); } catch { /* blocked */ }
  }
  return added;
}
