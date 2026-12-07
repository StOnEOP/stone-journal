import {
  ACCOUNT_TYPES,
  LEGACY_ACCOUNTS,
  type Account,
  type AccountDef,
  type AccountType,
  type JournalConfig,
  type Payout,
  type Trade,
} from '@/types/journal';

// Accounts are user-defined. Everything that lists, labels or totals accounts
// goes through these helpers so a renamed, archived or unknown account id
// never crashes a view or drops history.

const TYPE_KEYS = new Set<string>(ACCOUNT_TYPES.map((t) => t.key));
const ID_RE = /^[a-z0-9][a-z0-9-]{0,39}$/;

export const MAX_ACCOUNT_NAME = 40;

/** Display name. An id with no definition still shows, so its history is visible. */
export function accountName(config: JournalConfig, id: Account): string {
  return config.accounts.find((a) => a.id === id)?.name ?? `Unknown (${id})`;
}

export function accountDef(config: JournalConfig, id: Account): AccountDef | undefined {
  return config.accounts.find((a) => a.id === id);
}

export function startingBalanceOf(config: JournalConfig, id: Account): number {
  return accountDef(config, id)?.startingBalance ?? 0;
}

/** Accounts you can log new trades or cash flow against. */
export function activeAccounts(config: JournalConfig): AccountDef[] {
  return config.accounts.filter((a) => !a.archived);
}

/**
 * Every account id that matters for totals and filters: all defined accounts
 * (archived included, in settings order) plus any id found in trades or
 * payouts that has no definition.
 */
export function allAccountIds(
  config: JournalConfig,
  trades: readonly Pick<Trade, 'account'>[] = [],
  payouts: readonly Pick<Payout, 'account'>[] = [],
): Account[] {
  const ids = config.accounts.map((a) => a.id);
  const seen = new Set(ids);
  for (const t of trades) if (!seen.has(t.account)) { seen.add(t.account); ids.push(t.account); }
  for (const p of payouts) if (p.account && !seen.has(p.account)) { seen.add(p.account); ids.push(p.account); }
  return ids;
}

/** Trade and cash-flow counts per account id. */
export function accountUsage(
  trades: readonly Pick<Trade, 'account'>[],
  payouts: readonly Pick<Payout, 'account'>[],
): Map<Account, { trades: number; payouts: number }> {
  const m = new Map<Account, { trades: number; payouts: number }>();
  const get = (id: Account) => {
    let u = m.get(id);
    if (!u) { u = { trades: 0, payouts: 0 }; m.set(id, u); }
    return u;
  };
  for (const t of trades) get(t.account).trades += 1;
  for (const p of payouts) if (p.account) get(p.account).payouts += 1;
  return m;
}

/** Stable id from a name: lower-case slug, unique among existing ids. */
export function newAccountId(name: string, existing: readonly string[]): string {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32) || 'account';
  const taken = new Set(existing);
  if (!taken.has(base)) return base;
  for (let i = 2; ; i++) {
    const id = `${base}-${i}`;
    if (!taken.has(id)) return id;
  }
}

/** Problems that block saving the account list, or null when it is valid. */
export function validateAccounts(list: readonly AccountDef[]): string | null {
  const names = new Set<string>();
  for (const a of list) {
    const name = a.name.trim();
    if (!name) return 'Every account needs a name.';
    if (name.length > MAX_ACCOUNT_NAME) return `Account names must be ${MAX_ACCOUNT_NAME} characters or fewer.`;
    const key = name.toLowerCase();
    if (names.has(key)) return `Two accounts are named "${name}". Names must be unique.`;
    names.add(key);
    if (!Number.isFinite(a.startingBalance) || a.startingBalance < 0) return `Starting balance for ${name} must be 0 or more.`;
  }
  return null;
}

/**
 * Read an account list from stored config. Accepts the current array form and
 * the original { nado: { startingBalance }, hyperliquid: {...} } record, so the
 * existing config migrates without losing balances.
 */
export function sanitizeAccounts(input: unknown): AccountDef[] {
  if (Array.isArray(input)) {
    const out: AccountDef[] = [];
    const ids = new Set<string>();
    for (const raw of input) {
      if (!raw || typeof raw !== 'object') continue;
      const r = raw as Record<string, unknown>;
      if (typeof r.id !== 'string' || !ID_RE.test(r.id) || ids.has(r.id)) continue;
      const name = typeof r.name === 'string' && r.name.trim() ? r.name.trim().slice(0, MAX_ACCOUNT_NAME) : r.id;
      const type = typeof r.type === 'string' && TYPE_KEYS.has(r.type) ? (r.type as AccountType) : 'other';
      const sb = typeof r.startingBalance === 'number' && Number.isFinite(r.startingBalance) && r.startingBalance >= 0 ? r.startingBalance : 0;
      ids.add(r.id);
      out.push({ id: r.id, name, type, startingBalance: sb, archived: r.archived === true });
    }
    return out;
  }
  if (input && typeof input === 'object') {
    // Legacy record form. Keep the default order and names for the known ids.
    const rec = input as Record<string, unknown>;
    const out: AccountDef[] = [];
    for (const def of LEGACY_ACCOUNTS) {
      const v = rec[def.id];
      if (v === undefined) continue;
      const sb = v && typeof v === 'object' && typeof (v as { startingBalance?: unknown }).startingBalance === 'number'
        ? (v as { startingBalance: number }).startingBalance
        : def.startingBalance;
      out.push({ ...def, startingBalance: Number.isFinite(sb) ? sb : def.startingBalance });
    }
    for (const [id, v] of Object.entries(rec)) {
      if (out.some((a) => a.id === id) || !ID_RE.test(id)) continue;
      const sb = v && typeof v === 'object' ? (v as { startingBalance?: unknown }).startingBalance : 0;
      out.push({ id, name: id, type: 'other', startingBalance: typeof sb === 'number' && Number.isFinite(sb) ? sb : 0, archived: false });
    }
    return out;
  }
  return [];
}

/** Accounts grouped by type. Groups appear in the order their first account appears; rows keep settings order. */
export function groupByType<T extends { type: AccountType }>(rows: readonly T[]): Array<{ type: AccountType; label: string; rows: T[] }> {
  const groups: Array<{ type: AccountType; label: string; rows: T[] }> = [];
  for (const r of rows) {
    let g = groups.find((x) => x.type === r.type);
    if (!g) {
      g = { type: r.type, label: ACCOUNT_TYPES.find((t) => t.key === r.type)?.label ?? 'Other', rows: [] };
      groups.push(g);
    }
    g.rows.push(r);
  }
  return groups;
}
