import { describe, expect, it } from 'vitest';
import {
  accountCapitalLookup,
  addDays,
  alignBenchmark,
  flatHistory,
  buildDailyReturns,
  computeMetrics,
  correlation,
  drawdownSeries,
  growthIndex,
  monthlyReturns,
  rMultiple,
} from '@/features/performance/metrics';
import type { JournalConfig, Payout, Trade } from '@/types/journal';

const config: JournalConfig = {
  name: 'PQ Journal',
  accounts: [
    { id: 'nado', name: 'Nado', type: 'perps', startingBalance: 1000, archived: false },
    { id: 'hyperliquid', name: 'Hyperliquid', type: 'perps', startingBalance: 1000, archived: false },
  ],
  maxScalpsPerDay: 3,
  maxDailyLoss: null,
  homeCurrency: null,
};

function trade(date: string, pnl: number, account: Trade['account'] = 'nado', risk = 10): Trade {
  return {
    id: `${date}-${pnl}`, trade_date: date, account, asset: 'BTC', trade_num: null,
    trade_type: 'scalp', direction: 'long', result: pnl > 0 ? 'win' : pnl < 0 ? 'loss' : 'be',
    followed_rules: true, risk_usd: risk, pnl_usd: pnl, notes: null, position_open: false, close_pct: null,
  };
}

function cash(date: string, amount: number, account: Payout['account'] = 'nado'): Payout {
  return { id: `${date}-${amount}`, date, amount, source: '', account };
}

describe('buildDailyReturns', () => {
  it('fills every calendar day and compounds', () => {
    const rows = buildDailyReturns([trade('2026-01-01', 100), trade('2026-01-03', 110)], [], config, ['nado'], '2026-01-03');
    expect(rows.map((r) => r.date)).toEqual(['2026-01-01', '2026-01-02', '2026-01-03']);
    expect(rows[0].ret).toBeCloseTo(0.1);
    expect(rows[1].ret).toBe(0);
    expect(rows[2].ret).toBeCloseTo(0.1); // 110 / 1100
  });

  it('never counts a withdrawal as a loss', () => {
    const rows = buildDailyReturns([trade('2026-01-01', 100)], [cash('2026-01-02', -500)], config, ['nado'], '2026-01-02');
    expect(rows[1].ret).toBe(0);
    expect(rows[1].endEquity).toBe(600);
  });

  it('includes same-day deposits in the capital at risk', () => {
    const rows = buildDailyReturns([trade('2026-01-01', 200)], [cash('2026-01-01', 1000)], config, ['nado'], '2026-01-01');
    expect(rows[0].capital).toBe(2000);
    expect(rows[0].ret).toBeCloseTo(0.1);
  });

  it('extends to the requested end date', () => {
    const rows = buildDailyReturns([trade('2026-01-01', 10)], [], config, ['nado'], '2026-01-05');
    expect(rows).toHaveLength(5);
  });

  it('crosses DST and month boundaries without skipping or repeating days', () => {
    const rows = buildDailyReturns([trade('2026-03-07', 1)], [], config, ['nado'], '2026-04-02');
    const dates = rows.map((r) => r.date);
    expect(new Set(dates).size).toBe(dates.length);
    expect(dates).toContain('2026-03-08');
    expect(dates).toContain('2026-03-31');
    expect(dates.at(-1)).toBe('2026-04-02');
  });
});

describe('index, drawdown, months', () => {
  const rets = [
    { date: '2026-01-30', ret: 0.1 },
    { date: '2026-01-31', ret: -0.2 },
    { date: '2026-02-01', ret: 0.05 },
  ];

  it('growth index starts at 1 the day before', () => {
    const idx = growthIndex(rets);
    expect(idx[0]).toEqual({ date: '2026-01-29', value: 1 });
    expect(idx.at(-1)!.value).toBeCloseTo(1.1 * 0.8 * 1.05);
  });

  it('drawdown is measured from the running peak', () => {
    const dd = drawdownSeries(growthIndex(rets));
    expect(dd[2].value).toBeCloseTo(-0.2);
    expect(dd[3].value).toBeCloseTo(0.8 * 1.05 - 1);
  });

  it('monthly returns compound within the month', () => {
    const m = monthlyReturns(rets);
    expect(m.get('2026-01')).toBeCloseTo(1.1 * 0.8 - 1);
    expect(m.get('2026-02')).toBeCloseTo(0.05);
  });
});

describe('computeMetrics', () => {
  it('withholds CAGR and Calmar under a year', () => {
    const trades = Array.from({ length: 90 }, (_, i) => trade(addDays('2026-01-01', i), i % 2 ? 10 : -5));
    const m = computeMetrics(buildDailyReturns(trades, [], config, ['nado'], '2026-03-31'));
    expect(m.cagr).toBeNull();
    expect(m.calmar).toBeNull();
    expect(m.sharpe).not.toBeNull();
    expect(m.reliable).toBe(true);
  });

  it('computes CAGR over a full year', () => {
    const rows = buildDailyReturns([trade('2025-01-01', 1000)], [], config, ['nado'], '2025-12-31');
    const m = computeMetrics(rows);
    expect(m.days).toBe(365);
    expect(m.totalReturn).toBeCloseTo(1);
    expect(m.cagr).toBeCloseTo(1);
  });

  it('flags short samples as unreliable', () => {
    const rows = buildDailyReturns([trade('2026-01-01', 10)], [], config, ['nado'], '2026-01-20');
    expect(computeMetrics(rows).reliable).toBe(false);
  });
});

describe('benchmarks', () => {
  it('carries the last close over closed-market days', () => {
    const closes = new Map([['2026-01-02', 100], ['2026-01-05', 110]]);
    const rows = alignBenchmark(closes, ['2026-01-03', '2026-01-04', '2026-01-05']);
    expect(rows).not.toBeNull();
    expect(rows!.map((r) => r.traded)).toEqual([false, false, true]);
    expect(rows![2].ret).toBeCloseTo(0.1);
  });

  it('returns null when history does not reach the window start', () => {
    expect(alignBenchmark(new Map([['2026-02-01', 1]]), ['2026-01-01'])).toBeNull();
  });

  it('correlation compounds strategy returns over market-closed days', () => {
    const n = 40;
    const strat: { ret: number }[] = [];
    const bench: { date: string; ret: number; traded: boolean }[] = [];
    for (let i = 0; i < n; i++) {
      const r = Math.sin(i) / 100;
      strat.push({ ret: r });
      bench.push({ date: String(i), ret: r, traded: true });
    }
    expect(correlation(strat, bench).value).toBeCloseTo(1);
    expect(correlation(strat.slice(0, 10), bench.slice(0, 10)).value).toBeNull();
  });
});

describe('per-trade helpers', () => {
  it('R-multiple is null without risk', () => {
    expect(rMultiple({ pnl_usd: 50, risk_usd: 25 })).toBe(2);
    expect(rMultiple({ pnl_usd: 50, risk_usd: 0 })).toBeNull();
  });

  it('account capital lookup uses the start-of-day balance', () => {
    const look = accountCapitalLookup([trade('2026-01-01', 100), trade('2026-01-02', 50)], [], config);
    expect(look('nado', '2026-01-01')).toBe(1000);
    expect(look('nado', '2026-01-02')).toBe(1100);
  });
});

describe('flatHistory', () => {
  it('builds a flat 0% history ending today, so a new journal still renders charts', () => {
    const rows = flatHistory('2026-03-01', 500, 3);
    expect(rows.map((r) => r.date)).toEqual(['2026-02-27', '2026-02-28', '2026-03-01']);
    expect(rows.every((r) => r.ret === 0 && r.capital === 500)).toBe(true);
    expect(computeMetrics(rows).totalReturn).toBe(0);
  });
});
