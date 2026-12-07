import type { Trade, TradeDraft } from '@/types/journal';

export async function listTrades(opts?: { from?: string; to?: string }): Promise<Trade[]> {
  const params = new URLSearchParams();
  if (opts?.from) params.set('from', opts.from);
  if (opts?.to) params.set('to', opts.to);
  const qs = params.toString();
  const res = await fetch(`/api/trades${qs ? `?${qs}` : ''}`);
  if (!res.ok) throw new Error(`listTrades failed: ${res.status}`);
  const body = await res.json();
  return (body.trades ?? []) as Trade[];
}

export async function createTrade(draft: TradeDraft): Promise<Trade> {
  const res = await fetch('/api/trades', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(draft),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? `createTrade failed: ${res.status}`);
  }
  const body = await res.json();
  return body.trade as Trade;
}

export async function updateTrade(id: string, patch: Partial<TradeDraft>): Promise<Trade> {
  const res = await fetch(`/api/trades?id=${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? `updateTrade failed: ${res.status}`);
  }
  const body = await res.json();
  return body.trade as Trade;
}

export async function deleteTrade(id: string): Promise<void> {
  const res = await fetch(`/api/trades?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? `deleteTrade failed: ${res.status}`);
  }
}

/** Permanently delete every trade on one account. The server requires confirm === account. */
export async function deleteAccountTrades(account: string): Promise<number> {
  const q = `account=${encodeURIComponent(account)}&confirm=${encodeURIComponent(account)}`;
  const res = await fetch(`/api/trades?${q}`, { method: 'DELETE' });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? `deleteAccountTrades failed: ${res.status}`);
  }
  const body = await res.json().catch(() => ({}));
  return typeof body.deleted === 'number' ? body.deleted : 0;
}
