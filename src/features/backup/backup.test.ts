import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Trade } from '@/types/journal';

// In-memory stand-ins for the data layer, so the backup logic runs as in either mode.
const store = vi.hoisted(() => ({ trades: [] as Trade[], settings: new Map<string, unknown>() }));

vi.mock('@/lib/api/trades', () => ({
  listTrades: async () => store.trades,
  createTrade: async (draft: Trade) => { store.trades = [draft, ...store.trades]; return draft; },
}));
vi.mock('@/lib/api/cloudSettings', () => ({
  getCloudSetting: async (key: string) => store.settings.get(key) ?? null,
  setCloudSetting: async (key: string, value: unknown) => { store.settings.set(key, value); },
}));

const { applyRestore, buildBackup, parseBackup, planRestore } = await import('@/features/backup/backup');

function trade(id: string, pnl = 10): Trade {
  return {
    id, trade_date: '2026-11-02', account: 'acct', asset: 'BTC', trade_num: null, trade_type: 'scalp',
    direction: 'long', result: 'win', followed_rules: true, risk_usd: 10, pnl_usd: pnl, notes: null,
    position_open: false, close_pct: null, created_at: '2026-11-02T10:00:00Z',
  } as Trade;
}

const config = (accounts: unknown[]) => ({ name: 'J', accounts, maxScalpsPerDay: 3, maxDailyLoss: null });

beforeEach(() => {
  store.trades = [];
  store.settings = new Map();
});

describe('backup', () => {
  it('round-trips trades and settings through the file format', async () => {
    store.trades = [{ ...trade('a'), user_id: 'default' } as Trade, trade('b')];
    store.settings.set('journal-config-v2', config([{ id: 'acct' }]));
    const text = JSON.stringify(await buildBackup());
    const b = parseBackup(text);
    expect(b.trades.map((t) => t.id)).toEqual(['a', 'b']);
    expect('user_id' in b.trades[0]).toBe(false);
    expect(b.settings['journal-config-v2']).toEqual(config([{ id: 'acct' }]));
  });

  it('rejects files that are not backups', () => {
    expect(() => parseBackup('nope')).toThrow(/not a PQ Journal backup/);
    expect(() => parseBackup('{"app":"other"}')).toThrow(/not a PQ Journal backup/);
    expect(() => parseBackup(JSON.stringify({ app: 'pq-journal', version: 99, trades: [], settings: {} }))).toThrow(/newer version/);
    expect(() => parseBackup(JSON.stringify({ app: 'pq-journal', version: 1, trades: [{ id: 1 }], settings: {} }))).toThrow(/damaged/);
  });

  it('restores into an empty journal: every trade and every setting', async () => {
    store.trades = [trade('a'), trade('b')];
    store.settings.set('journal-config-v2', config([{ id: 'acct' }]));
    store.settings.set('journal-payouts', [{ id: 'p' }]);
    const b = parseBackup(JSON.stringify(await buildBackup()));

    store.trades = [];
    store.settings = new Map();
    const plan = await planRestore(b);
    expect(plan.newTrades).toHaveLength(2);
    expect(plan.settings.every((s) => !s.journalHasOwn)).toBe(true);
    expect(await applyRestore(b, plan, false)).toBe(2);
    expect(store.trades.map((t) => t.id).sort()).toEqual(['a', 'b']);
    expect(store.settings.get('journal-payouts')).toEqual([{ id: 'p' }]);
  });

  it('only adds: skips trades already present and keeps existing settings unless asked', async () => {
    store.trades = [trade('a'), trade('b')];
    store.settings.set('journal-config-v2', config([{ id: 'old' }]));
    const b = parseBackup(JSON.stringify(await buildBackup()));

    store.trades = [trade('a', 999)];
    store.settings.set('journal-config-v2', config([{ id: 'mine' }]));
    const plan = await planRestore(b);
    expect(plan.newTrades.map((t) => t.id)).toEqual(['b']);
    expect(plan.alreadyHere).toBe(1);
    expect(plan.settings).toEqual([{ key: 'journal-config-v2', label: 'name and accounts', journalHasOwn: true }]);

    await applyRestore(b, plan, false);
    expect(store.trades.find((t) => t.id === 'a')?.pnl_usd).toBe(999); // untouched
    expect(store.settings.get('journal-config-v2')).toEqual(config([{ id: 'mine' }]));

    await applyRestore(b, { ...plan, newTrades: [] }, true);
    expect(store.settings.get('journal-config-v2')).toEqual(config([{ id: 'old' }]));
  });
});
