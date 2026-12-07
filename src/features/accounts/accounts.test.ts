import { describe, expect, it } from 'vitest';
import {
  accountName, accountUsage, activeAccounts, allAccountIds, groupByType, newAccountId, sanitizeAccounts, validateAccounts,
} from '@/features/accounts/accounts';
import { buildDailyReturns } from '@/features/performance/metrics';
import { breakdown } from '@/features/trades/breakdowns';
import { tradesCsv } from '@/features/trades/csv';
import type { AccountDef, JournalConfig, Trade } from '@/types/journal';

const def = (id: string, name: string, extra: Partial<AccountDef> = {}): AccountDef =>
  ({ id, name, type: 'perps', startingBalance: 1000, archived: false, ...extra });

const config = (accounts: AccountDef[]): JournalConfig =>
  ({ name: 'PQ Journal', accounts, maxScalpsPerDay: 3, maxDailyLoss: null, homeCurrency: null });

const trade = (account: string, pnl: number, date = '2026-11-02'): Trade => ({
  id: `${account}-${pnl}-${date}`, trade_date: date, account, asset: 'BTC', trade_num: null, trade_type: 'scalp',
  direction: 'long', result: pnl > 0 ? 'win' : 'loss', followed_rules: true, risk_usd: 10, pnl_usd: pnl,
  notes: null, position_open: false, close_pct: null,
});

describe('sanitizeAccounts', () => {
  it('migrates the original record of starting balances without losing them', () => {
    const out = sanitizeAccounts({ nado: { startingBalance: 1200 }, hyperliquid: { startingBalance: 3400 } });
    expect(out.map((a) => [a.id, a.name, a.type, a.startingBalance, a.archived])).toEqual([
      ['nado', 'Nado', 'perps', 1200, false],
      ['hyperliquid', 'Hyperliquid', 'perps', 3400, false],
    ]);
  });

  it('keeps an array in order and drops invalid or duplicate rows', () => {
    const out = sanitizeAccounts([
      { id: 'bybit', name: 'Bybit', type: 'spot', startingBalance: 500, archived: true },
      { id: 'bybit', name: 'Dup' },
      { id: 'Bad Id', name: 'x' },
      { id: 'hl', name: '  ', type: 'nope', startingBalance: -5 },
    ]);
    expect(out).toEqual([
      { id: 'bybit', name: 'Bybit', type: 'spot', startingBalance: 500, archived: true },
      { id: 'hl', name: 'hl', type: 'other', startingBalance: 0, archived: false },
    ]);
  });
});

describe('account helpers', () => {
  const cfg = config([def('nado', 'Nado'), def('bybit', 'Bybit', { type: 'spot', archived: true })]);

  it('names unknown ids instead of failing', () => {
    expect(accountName(cfg, 'nado')).toBe('Nado');
    expect(accountName(cfg, 'gone')).toBe('Unknown (gone)');
  });

  it('lists archived and unknown accounts for totals but only active ones for new entries', () => {
    expect(allAccountIds(cfg, [trade('gone', 5)], [{ account: 'other' }])).toEqual(['nado', 'bybit', 'gone', 'other']);
    expect(activeAccounts(cfg).map((a) => a.id)).toEqual(['nado']);
  });

  it('counts usage per account', () => {
    const u = accountUsage([trade('nado', 1), trade('nado', 2)], [{ account: 'nado' }, { account: undefined }]);
    expect(u.get('nado')).toEqual({ trades: 2, payouts: 1 });
  });

  it('makes unique slug ids', () => {
    expect(newAccountId('Bybit Futures', [])).toBe('bybit-futures');
    expect(newAccountId('Bybit', ['bybit', 'bybit-2'])).toBe('bybit-3');
    expect(newAccountId('!!!', [])).toBe('account');
  });

  it('validates names and balances', () => {
    expect(validateAccounts([def('a', 'A'), def('b', 'a')])).toMatch(/unique/);
    expect(validateAccounts([def('a', ' ')])).toMatch(/name/);
    expect(validateAccounts([def('a', 'A', { startingBalance: -1 })])).toMatch(/0 or more/);
    expect(validateAccounts([def('a', 'A'), def('b', 'B')])).toBeNull();
  });

  it('groups by type in order of first appearance', () => {
    const g = groupByType([def('s', 'S', { type: 'spot' }), def('p', 'P'), def('s2', 'S2', { type: 'spot' })]);
    expect(g.map((x) => [x.label, x.rows.map((r) => r.id)])).toEqual([['Spot', ['s', 's2']], ['Perps', ['p']]]);
  });
});

describe('user-defined accounts through the calculations', () => {
  it('renaming an account changes labels only, never the numbers', () => {
    const trades = [trade('nado', 100), trade('hyperliquid', -50)];
    const before = config([def('nado', 'Nado'), def('hyperliquid', 'Hyperliquid')]);
    const after = config([def('nado', 'My Nado'), def('hyperliquid', 'HL')]);
    expect(buildDailyReturns(trades, [], after, [], '2026-11-03')).toEqual(buildDailyReturns(trades, [], before, [], '2026-11-03'));
    const rows = breakdown(trades, 'account', (id) => accountName(after, id));
    expect(rows.map((r) => r.label).sort()).toEqual(['HL', 'My Nado']);
  });

  it('an archived account still counts toward all-account returns', () => {
    const trades = [trade('nado', 100)];
    const archived = config([def('nado', 'Nado', { archived: true })]);
    const rows = buildDailyReturns(trades, [], archived, [], '2026-11-02');
    expect(rows[0].ret).toBeCloseTo(0.1);
  });

  it('a trade on an unknown account is still counted (starting balance 0)', () => {
    const rows = buildDailyReturns([trade('ghost', 10), trade('nado', 100)], [], config([def('nado', 'Nado')]), [], '2026-11-02');
    expect(rows[0].pnl).toBe(110);
  });

  it('CSV exports the account name and keeps the id', () => {
    const csv = tradesCsv([trade('nado', 1)], (id) => accountName(config([def('nado', 'My Nado')]), id));
    const [header, row] = csv.trim().split('\r\n');
    expect(header.split(',').slice(0, 3)).toEqual(['date', 'account', 'account_id']);
    expect(row.split(',').slice(1, 3)).toEqual(['My Nado', 'nado']);
  });
});
