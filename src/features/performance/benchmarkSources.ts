import { LOCAL_MODE } from '@/lib/mode';

// Where benchmark prices come from.
// - Synced mode: the /api routes (BTC from Hyperliquid; S&P 500 from OANDA if a
//   token is set, otherwise Yahoo Finance).
// - Local mode: there is no server, so the browser asks the source directly.
//   BTC from Hyperliquid's public API. The S&P 500 needs a free Twelve Data key
//   (SPY, the ETF that tracks the index), saved in this browser from Settings.

export interface Candle { time: number; close: number }

const SPX_KEY_STORAGE = 'pq-twelvedata-key';

export function getSpxApiKey(): string {
  try { return localStorage.getItem(SPX_KEY_STORAGE) ?? ''; } catch { return ''; }
}

export function setSpxApiKey(key: string): void {
  try {
    if (key.trim()) localStorage.setItem(SPX_KEY_STORAGE, key.trim());
    else localStorage.removeItem(SPX_KEY_STORAGE);
  } catch { /* blocked storage */ }
}

/** Shown wherever the S&P 500 series is labelled. */
export const SPX_LABEL = LOCAL_MODE ? 'SPY' : 'SPX';

async function btcDirect(count: number): Promise<Candle[]> {
  const endTime = Date.now();
  const res = await fetch('https://api.hyperliquid.xyz/info', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'candleSnapshot', req: { coin: 'BTC', interval: '1d', startTime: endTime - count * 86_400_000, endTime } }),
  });
  if (!res.ok) throw new Error(`Hyperliquid ${res.status}`);
  const raw = (await res.json()) as Array<{ t: number; c: string }>;
  return raw.map((c) => ({ time: c.t, close: parseFloat(c.c) }));
}

async function spyDirect(count: number): Promise<Candle[]> {
  const key = getSpxApiKey();
  if (!key) throw new Error('not configured');
  const url = `https://api.twelvedata.com/time_series?symbol=SPY&interval=1day&outputsize=${Math.min(count, 5000)}&apikey=${encodeURIComponent(key)}`;
  const res = await fetch(url);
  const body = (await res.json()) as { status?: string; message?: string; values?: Array<{ datetime: string; close: string }> };
  if (!res.ok || body.status !== 'ok' || !body.values) throw new Error(body.message ?? `Twelve Data ${res.status}`);
  // Daily bars are dated by trading day; 00:00 UTC + the caller's 12h stays on that date.
  return body.values.map((v) => ({ time: Date.parse(`${v.datetime.slice(0, 10)}T00:00:00Z`), close: parseFloat(v.close) }));
}

async function viaApi(url: string): Promise<Candle[]> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status}`);
  const body = (await res.json()) as { candles?: Candle[] };
  return body.candles ?? [];
}

export function fetchBenchmark(key: 'btc' | 'spx', count: number): Promise<Candle[]> {
  if (LOCAL_MODE) return key === 'btc' ? btcDirect(count) : spyDirect(count);
  return viaApi(key === 'btc'
    ? `/api/hyperliquid-candles?symbol=BTC&interval=1d&count=${count}`
    : `/api/spx-candles?count=${count}`);
}
