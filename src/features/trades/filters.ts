import type { Account, DemonKey, Direction, Emotion, Trade, TradeResult, TradeType } from '@/types/journal';

/** Filter value meaning "field left empty" for the optional detail fields. */
export const NONE = '__none__';

// One filter object drives the trade log, the calendar day pick and the
// breakdown table, so clicking a breakdown row and picking a dropdown are the
// same action.

export interface TradeFilter {
  account?: Account;
  asset?: string;
  type?: TradeType;
  direction?: Direction;
  result?: TradeResult;
  rules?: 'followed' | 'broken';
  weekday?: number;   // 0 = Monday ... 6 = Sunday
  day?: string;       // YYYY-MM-DD, set from the calendar
  setup?: string;                     // or NONE
  emotion?: Emotion | typeof NONE;
  demon?: DemonKey | typeof NONE;     // trade has this demon, or has none
}

export type FilterKey = keyof TradeFilter;

export const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

/** Weekday of a YYYY-MM-DD date, Monday = 0. Timezone independent. */
export function weekdayOf(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

export function matches(t: Trade, f: TradeFilter, omit?: FilterKey): boolean {
  const on = (k: FilterKey) => k !== omit && f[k] !== undefined;
  if (on('account') && t.account !== f.account) return false;
  if (on('asset') && t.asset !== f.asset) return false;
  if (on('type') && t.trade_type !== f.type) return false;
  if (on('direction') && t.direction !== f.direction) return false;
  if (on('result') && t.result !== f.result) return false;
  if (on('rules') && t.followed_rules !== (f.rules === 'followed')) return false;
  if (on('weekday') && weekdayOf(t.trade_date) !== f.weekday) return false;
  if (on('day') && t.trade_date !== f.day) return false;
  if (on('setup') && (t.setup?.trim() || NONE) !== f.setup) return false;
  if (on('emotion') && (t.emotion ?? NONE) !== f.emotion) return false;
  if (on('demon')) {
    const ds = t.demons ?? [];
    if (f.demon === NONE ? ds.length > 0 : !ds.includes(f.demon as DemonKey)) return false;
  }
  return true;
}

/** Trades passing every filter, optionally ignoring one key (for cross-filtering). */
export function applyFilter(trades: readonly Trade[], f: TradeFilter, omit?: FilterKey): Trade[] {
  return trades.filter((t) => matches(t, f, omit));
}

export function activeFilterCount(f: TradeFilter): number {
  return Object.values(f).filter((v) => v !== undefined).length;
}

/** Set or clear one key, returning a new filter without undefined keys. */
export function setFilterKey<K extends FilterKey>(f: TradeFilter, key: K, value: TradeFilter[K] | undefined): TradeFilter {
  const next: TradeFilter = { ...f };
  if (value === undefined) delete next[key];
  else next[key] = value;
  return next;
}
