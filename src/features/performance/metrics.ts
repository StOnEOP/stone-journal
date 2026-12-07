import type { Account, JournalConfig, Payout, Trade } from '@/types/journal';
import { allAccountIds, startingBalanceOf } from '@/features/accounts/accounts';

// ─── Time-weighted daily returns ─────────────────────────────────────────────
//
// One row per calendar day (crypto trades 365 days a year). A day's return is
// that day's realized P&L divided by the capital available that day:
//   capital = previous day's ending equity + that day's deposits
// Withdrawals land after the day's P&L. Deposits and withdrawals therefore never
// show up as gains or losses, and the curve compounds.

export interface DailyRow {
  date: string;          // YYYY-MM-DD
  pnl: number;           // realized P&L booked that day (USD)
  cash: number;          // account deposits (+) / withdrawals (-) that day (USD)
  capital: number;       // denominator for the day's return
  endEquity: number;     // equity at end of day
  ret: number;           // daily return, fraction
}

export function addDays(iso: string, delta: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return dt.toISOString().slice(0, 10);
}

export function buildDailyReturns(
  trades: readonly Trade[],
  payouts: readonly Payout[],
  config: JournalConfig,
  /** Accounts to include; empty means every account (archived and unknown ids too). */
  accounts: readonly Account[],
  to: string,
): DailyRow[] {
  const included = new Set<Account>(accounts.length ? accounts : allAccountIds(config, trades, payouts));
  const byDay = new Map<string, { pnl: number; cash: number }>();
  const bucket = (date: string) => {
    let b = byDay.get(date);
    if (!b) { b = { pnl: 0, cash: 0 }; byDay.set(date, b); }
    return b;
  };
  for (const t of trades) if (included.has(t.account)) bucket(t.trade_date).pnl += t.pnl_usd;
  for (const p of payouts) if (p.account && included.has(p.account)) bucket(p.date).cash += p.amount;

  const dates = [...byDay.keys()].sort();
  if (dates.length === 0) return [];

  let equity = 0;
  for (const a of included) equity += startingBalanceOf(config, a);

  const rows: DailyRow[] = [];
  const end = to > dates[dates.length - 1] ? to : dates[dates.length - 1];
  for (let d = dates[0]; d <= end; d = addDays(d, 1)) {
    const b = byDay.get(d);
    const pnl = b?.pnl ?? 0;
    const cash = b?.cash ?? 0;
    const capital = equity + Math.max(cash, 0);
    const ret = capital > 0 ? pnl / capital : 0;
    equity = equity + pnl + cash;
    rows.push({ date: d, pnl, cash, capital, endEquity: equity, ret });
  }
  return rows;
}

/** Days shown before the first trade, so a new journal renders flat charts. */
export const EMPTY_HISTORY_DAYS = 30;

/** A flat 0% history ending on `to`, used until anything has been logged. */
export function flatHistory(to: string, capital: number, days = EMPTY_HISTORY_DAYS): DailyRow[] {
  const rows: DailyRow[] = [];
  for (let d = addDays(to, -(days - 1)); d <= to; d = addDays(d, 1)) {
    rows.push({ date: d, pnl: 0, cash: 0, capital, endEquity: capital, ret: 0 });
  }
  return rows;
}

// ─── Derived series ──────────────────────────────────────────────────────────

export interface IndexPoint { date: string; value: number }

/** Growth of 1 unit. The first point is the base (1.0) on the day before `rets[0]`. */
export function growthIndex(rets: ReadonlyArray<{ date: string; ret: number }>): IndexPoint[] {
  if (rets.length === 0) return [];
  const out: IndexPoint[] = [{ date: addDays(rets[0].date, -1), value: 1 }];
  let v = 1;
  for (const r of rets) {
    v *= 1 + r.ret;
    out.push({ date: r.date, value: v });
  }
  return out;
}

/** Drawdown from running peak, as a fraction (<= 0). */
export function drawdownSeries(index: readonly IndexPoint[]): IndexPoint[] {
  let peak = -Infinity;
  return index.map((p) => {
    if (p.value > peak) peak = p.value;
    return { date: p.date, value: peak > 0 ? p.value / peak - 1 : 0 };
  });
}

export function compound(rets: Iterable<number>): number {
  let v = 1;
  for (const r of rets) v *= 1 + r;
  return v - 1;
}

/** Compounded return per calendar month, keyed "YYYY-MM". */
export function monthlyReturns(rets: ReadonlyArray<{ date: string; ret: number }>): Map<string, number> {
  const acc = new Map<string, number>();
  for (const r of rets) {
    const key = r.date.slice(0, 7);
    acc.set(key, (1 + (acc.get(key) ?? 0)) * (1 + r.ret) - 1);
  }
  return acc;
}

/** Compounded return per calendar year, keyed "YYYY". */
export function yearlyReturns(rets: ReadonlyArray<{ date: string; ret: number }>): Map<string, number> {
  const acc = new Map<string, number>();
  for (const r of rets) {
    const key = r.date.slice(0, 4);
    acc.set(key, (1 + (acc.get(key) ?? 0)) * (1 + r.ret) - 1);
  }
  return acc;
}

// ─── Summary metrics ─────────────────────────────────────────────────────────

export const PERIODS_PER_YEAR = 365;
/** Below this many days, Sharpe/Sortino/vol are shown but flagged as unreliable. */
export const MIN_DAYS_RELIABLE = 60;
/** CAGR and Calmar need a full year, otherwise one good month annualizes into nonsense. */
export const MIN_DAYS_ANNUAL = 365;
export const MIN_DAYS_CORRELATION = 30;

export interface PerformanceMetrics {
  days: number;
  totalReturn: number;
  cagr: number | null;
  volatility: number | null;    // annualized
  sharpe: number | null;        // risk-free = 0
  sortino: number | null;       // risk-free = 0, downside deviation over all days
  maxDrawdown: number;          // fraction, <= 0
  calmar: number | null;
  positiveMonths: number | null; // fraction of months with return > 0
  months: number;
  bestMonth: { key: string; ret: number } | null;
  worstMonth: { key: string; ret: number } | null;
  reliable: boolean;            // days >= MIN_DAYS_RELIABLE
}

function mean(xs: readonly number[]): number {
  return xs.reduce((s, x) => s + x, 0) / xs.length;
}

function stdev(xs: readonly number[]): number {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1));
}

export function computeMetrics(rows: ReadonlyArray<{ date: string; ret: number }>): PerformanceMetrics {
  const days = rows.length;
  const rets = rows.map((r) => r.ret);
  const totalReturn = compound(rets);
  const index = growthIndex(rows);
  const maxDrawdown = Math.min(0, ...drawdownSeries(index).map((p) => p.value));

  const cagr = days >= MIN_DAYS_ANNUAL ? (1 + totalReturn) ** (PERIODS_PER_YEAR / days) - 1 : null;

  const sd = stdev(rets);
  const volatility = days >= 2 ? sd * Math.sqrt(PERIODS_PER_YEAR) : null;
  const sharpe = days >= 2 && sd > 0 ? (mean(rets) / sd) * Math.sqrt(PERIODS_PER_YEAR) : null;
  const downside = days >= 2 ? Math.sqrt(rets.reduce((s, r) => s + Math.min(r, 0) ** 2, 0) / days) : 0;
  const sortino = days >= 2 && downside > 0 ? (mean(rets) / downside) * Math.sqrt(PERIODS_PER_YEAR) : null;
  const calmar = cagr != null && maxDrawdown < 0 ? cagr / Math.abs(maxDrawdown) : null;

  const monthly = [...monthlyReturns(rows).entries()];
  const positiveMonths = monthly.length ? monthly.filter(([, r]) => r > 0).length / monthly.length : null;
  let bestMonth: PerformanceMetrics['bestMonth'] = null;
  let worstMonth: PerformanceMetrics['worstMonth'] = null;
  for (const [key, ret] of monthly) {
    if (!bestMonth || ret > bestMonth.ret) bestMonth = { key, ret };
    if (!worstMonth || ret < worstMonth.ret) worstMonth = { key, ret };
  }

  return {
    days, totalReturn, cagr, volatility, sharpe, sortino, maxDrawdown, calmar,
    positiveMonths, months: monthly.length, bestMonth, worstMonth,
    reliable: days >= MIN_DAYS_RELIABLE,
  };
}

// ─── Benchmarks ──────────────────────────────────────────────────────────────

export type CloseMap = ReadonlyMap<string, number>; // YYYY-MM-DD → close

export interface BenchmarkRow { date: string; ret: number; traded: boolean }

/**
 * Daily benchmark returns aligned to `dates`. Days the market was closed
 * (SPX weekends/holidays) carry the last close forward: ret 0, traded false.
 */
export function alignBenchmark(closes: CloseMap, dates: readonly string[]): BenchmarkRow[] | null {
  if (dates.length === 0 || closes.size === 0) return null;
  const sorted = [...closes.keys()].sort();
  // Last close on or before the day before the window.
  const before = addDays(dates[0], -1);
  let prev: number | null = null;
  for (const d of sorted) {
    if (d > before) break;
    prev = closes.get(d)!;
  }
  if (prev == null) return null; // benchmark history doesn't reach the window start

  return dates.map((date) => {
    const c = closes.get(date);
    if (c == null) return { date, ret: 0, traded: false };
    const ret = c / prev! - 1;
    prev = c;
    return { date, ret, traded: true };
  });
}

/**
 * Pearson correlation of daily returns. Strategy returns are compounded across
 * days the benchmark was closed, so a Monday SPX return (Fri→Mon) is paired with
 * the strategy's Sat+Sun+Mon return.
 */
export function correlation(
  strategy: ReadonlyArray<{ ret: number }>,
  bench: readonly BenchmarkRow[],
): { value: number | null; n: number } {
  const xs: number[] = [];
  const ys: number[] = [];
  let pending = 1;
  for (let i = 0; i < bench.length; i++) {
    pending *= 1 + strategy[i].ret;
    if (bench[i].traded) {
      xs.push(pending - 1);
      ys.push(bench[i].ret);
      pending = 1;
    }
  }
  const n = xs.length;
  if (n < MIN_DAYS_CORRELATION) return { value: null, n };
  const mx = mean(xs), my = mean(ys);
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my);
    sxx += (xs[i] - mx) ** 2;
    syy += (ys[i] - my) ** 2;
  }
  if (sxx === 0 || syy === 0) return { value: null, n };
  return { value: sxy / Math.sqrt(sxx * syy), n };
}

// ─── Per-trade helpers ───────────────────────────────────────────────────────

/** R-multiple: P&L in units of planned risk. Null when no risk was recorded. */
export function rMultiple(t: Pick<Trade, 'pnl_usd' | 'risk_usd'>): number | null {
  return t.risk_usd > 0 ? t.pnl_usd / t.risk_usd : null;
}

/**
 * Capital available in each account at the start of each date (previous day's
 * ending equity plus same-day deposits). Used to express a trade's risk and
 * P&L as a % of the account in share mode.
 */
export function accountCapitalLookup(
  trades: readonly Trade[],
  payouts: readonly Payout[],
  config: JournalConfig,
): (account: Account, date: string) => number | null {
  const cache = new Map<Account, Map<string, number>>();
  return (account, date) => {
    let m = cache.get(account);
    if (!m) {
      m = new Map(buildDailyReturns(trades, payouts, config, [account], date).map((r) => [r.date, r.capital]));
      cache.set(account, m);
    }
    const v = m.get(date);
    return v != null && v > 0 ? v : null;
  };
}

/**
 * R-multiple implied by prices: (exit - entry) / (entry - stop). The same
 * formula holds for shorts (both terms flip sign). Null unless all three
 * prices are set and the stop differs from the entry.
 */
export function priceR(t: Pick<Trade, 'entry_price' | 'stop_price' | 'exit_price'>): number | null {
  const { entry_price: e, stop_price: s, exit_price: x } = t;
  if (e == null || s == null || x == null || e === s) return null;
  return (x - e) / (e - s);
}

/** True when the stop sits on the wrong side of the entry for the direction. */
export function stopOnWrongSide(direction: Trade['direction'], entry: number, stop: number): boolean {
  return direction === 'long' ? stop >= entry : stop <= entry;
}
