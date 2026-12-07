import { describe, expect, it } from 'vitest';
import type { Trade } from '@/types/journal';
import { breakdown } from '@/features/trades/breakdowns';
import { activeFilterCount, applyFilter, setFilterKey, weekdayOf } from '@/features/trades/filters';
import { toCsv, tradesCsv } from '@/features/trades/csv';
import { priceR } from '@/features/performance/metrics';

let n = 0;
function trade(p: Partial<Trade>): Trade {
  return {
    id: `t${++n}`, trade_date: '2026-12-01', account: 'hyperliquid', asset: 'BTC', trade_num: null,
    trade_type: 'scalp', direction: 'long', result: 'win', followed_rules: true, risk_usd: 100, pnl_usd: 200,
    notes: null, position_open: false, close_pct: null, ...p,
  };
}

const trades = [
  trade({ asset: 'BTC', pnl_usd: 300, result: 'win' }),                                   // +3R
  trade({ asset: 'BTC', pnl_usd: -100, result: 'loss', followed_rules: false }),          // -1R
  trade({ asset: 'ETH', pnl_usd: -50, result: 'loss', direction: 'short' }),              // -0.5R
  trade({ asset: 'ETH', pnl_usd: 0, result: 'be', risk_usd: 0, trade_date: '2026-12-06' }), // no R, Sunday
];

describe('weekdayOf', () => {
  it('is Monday-based and timezone independent', () => {
    expect(weekdayOf('2026-11-30')).toBe(0); // Monday
    expect(weekdayOf('2026-12-06')).toBe(6); // Sunday
  });
});

describe('breakdown', () => {
  it('scores groups in R and dollars', () => {
    const [btc, eth] = breakdown(trades, 'asset');
    expect(btc).toMatchObject({ label: 'BTC', trades: 2, wins: 1, losses: 1, winRate: 0.5, pnl: 200, totalR: 2, avgR: 1, profitFactor: 3 });
    expect(eth).toMatchObject({ label: 'ETH', trades: 2, be: 1, winRate: 0, totalR: -0.5, rTrades: 1, avgR: -0.5, profitFactor: 0 });
  });

  it('keeps weekday and rules in natural order', () => {
    expect(breakdown(trades, 'weekday').map((r) => r.label)).toEqual(['Tue', 'Sun']);
    expect(breakdown(trades, 'rules').map((r) => r.key)).toEqual(['followed', 'broken']);
  });

  it('PF is Infinity with no losses and null with no P&L', () => {
    expect(breakdown([trade({})], 'asset')[0].profitFactor).toBe(Infinity);
    expect(breakdown([trade({ pnl_usd: 0, result: 'be' })], 'asset')[0].profitFactor).toBeNull();
  });
});

describe('filters', () => {
  it('combines keys and can omit one for cross-filtering', () => {
    const f = { asset: 'BTC', rules: 'broken' as const };
    expect(applyFilter(trades, f)).toHaveLength(1);
    expect(applyFilter(trades, f, 'asset')).toHaveLength(1);
    expect(applyFilter(trades, f, 'rules')).toHaveLength(2);
    expect(applyFilter(trades, { weekday: 6 })).toHaveLength(1);
  });

  it('setFilterKey clears keys instead of storing undefined', () => {
    const f = setFilterKey({ asset: 'BTC' }, 'asset', undefined);
    expect(f).toEqual({});
    expect(activeFilterCount(setFilterKey(f, 'weekday', 0))).toBe(1);
  });
});

describe('csv', () => {
  it('quotes, escapes and neutralises formulas', () => {
    expect(toCsv([['a,b', 'say "hi"', '=SUM(A1)', null, 1.5, true]])).toBe('"a,b","say ""hi""",\'=SUM(A1),,1.5,true\r\n');
  });

  it('exports trades with an R column', () => {
    const lines = tradesCsv([trades[0], trades[3]]).trim().split('\r\n');
    expect(lines[0]).toContain('r_multiple');
    expect(lines[1].split(',')[10]).toBe('3');
    expect(lines[2].split(',')[10]).toBe('');
  });
});

describe('step 4 detail fields', () => {
  const detailed = [
    trade({ setup: 'VWAP reclaim', demons: ['entered_too_soon', 'bet_too_large'], emotion: 'fomo', pnl_usd: -100, result: 'loss' }),
    trade({ setup: 'VWAP reclaim', demons: ['entered_too_soon'], pnl_usd: 200 }),
    trade({ setup: null, demons: null }),
    trade({}), // pre-migration row: fields absent entirely
  ];

  it('groups untagged trades last under a None row', () => {
    const rows = breakdown(detailed, 'setup');
    expect(rows.map((r) => [r.label, r.trades])).toEqual([['VWAP reclaim', 2], ['No setup tagged', 2]]);
  });

  it('counts a trade in every demon it has', () => {
    const rows = breakdown(detailed, 'demon');
    expect(rows.map((r) => [r.key, r.trades])).toEqual([['entered_too_soon', 2], ['bet_too_large', 1], ['__none__', 2]]);
  });

  it('filters by setup, emotion, demon and their empty values', () => {
    expect(applyFilter(detailed, { setup: 'VWAP reclaim' })).toHaveLength(2);
    expect(applyFilter(detailed, { setup: '__none__' })).toHaveLength(2);
    expect(applyFilter(detailed, { demon: 'bet_too_large' })).toHaveLength(1);
    expect(applyFilter(detailed, { demon: '__none__' })).toHaveLength(2);
    expect(applyFilter(detailed, { emotion: 'fomo' })).toHaveLength(1);
    expect(applyFilter(detailed, { emotion: '__none__' })).toHaveLength(3);
  });
});

describe('priceR', () => {
  it('works for longs and shorts and needs all three prices', () => {
    expect(priceR({ entry_price: 100, stop_price: 95, exit_price: 115 })).toBe(3);
    expect(priceR({ entry_price: 100, stop_price: 110, exit_price: 90 })).toBe(1);
    expect(priceR({ entry_price: 100, stop_price: 110, exit_price: 105 })).toBe(-0.5);
    expect(priceR({ entry_price: 100, stop_price: null, exit_price: 105 })).toBeNull();
    expect(priceR({ entry_price: 100, stop_price: 100, exit_price: 105 })).toBeNull();
  });
});
