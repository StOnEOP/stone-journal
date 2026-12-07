import type { Trade, TradeDraft } from '@/types/journal';
import { kvGet, kvSet } from '@/lib/local/db';

// Local mode: all trades live in one IndexedDB record, newest first, matching
// the server's ordering (trade_date desc, created_at desc).

const KEY = 'trades';

async function load(): Promise<Trade[]> {
  return (await kvGet<Trade[]>(KEY)) ?? [];
}

function sort(list: Trade[]): Trade[] {
  return [...list].sort((a, b) =>
    b.trade_date.localeCompare(a.trade_date) || (b.created_at ?? '').localeCompare(a.created_at ?? ''));
}

export async function listTrades(opts?: { from?: string; to?: string }): Promise<Trade[]> {
  return (await load()).filter((t) =>
    (!opts?.from || t.trade_date >= opts.from) && (!opts?.to || t.trade_date <= opts.to));
}

export async function createTrade(draft: TradeDraft & { id?: string }): Promise<Trade> {
  const list = await load();
  const now = new Date().toISOString();
  const trade: Trade = { created_at: now, updated_at: now, ...draft, id: draft.id ?? crypto.randomUUID() } as Trade;
  if (list.some((t) => t.id === trade.id)) throw new Error('A trade with this id already exists');
  await kvSet(KEY, sort([trade, ...list]));
  return trade;
}

export async function updateTrade(id: string, patch: Partial<TradeDraft>): Promise<Trade> {
  const list = await load();
  const i = list.findIndex((t) => t.id === id);
  if (i < 0) throw new Error('Trade not found');
  const updated: Trade = { ...list[i], ...patch, id, updated_at: new Date().toISOString() };
  list[i] = updated;
  await kvSet(KEY, sort(list));
  return updated;
}

export async function deleteTrade(id: string): Promise<void> {
  await kvSet(KEY, (await load()).filter((t) => t.id !== id));
}

export async function deleteAccountTrades(account: string): Promise<number> {
  const list = await load();
  const kept = list.filter((t) => t.account !== account);
  await kvSet(KEY, kept);
  return list.length - kept.length;
}
