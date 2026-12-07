import { LOCAL_MODE } from '@/lib/mode';

// Where benchmark prices come from. No keys or accounts in any setup.
// - BTC: Hyperliquid. The synced setup goes through /api; the local setups ask
//   Hyperliquid directly, since it allows browser requests.
// - S&P 500: always /api/spx-candles. Every setup has it: a Vercel function in
//   the synced and local-on-Vercel setups, and the local server's built-in
//   route in `npm start` (vite.config.ts). It reads Yahoo Finance, or OANDA
//   when a synced setup sets OANDA_API_TOKEN.

export interface Candle { time: number; close: number }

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

async function viaApi(url: string): Promise<Candle[]> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status}`);
  const body = (await res.json()) as { candles?: Candle[] };
  return body.candles ?? [];
}

export function fetchBenchmark(key: 'btc' | 'spx', count: number): Promise<Candle[]> {
  if (key === 'spx') return viaApi(`/api/spx-candles?count=${count}`);
  return LOCAL_MODE ? btcDirect(count) : viaApi(`/api/hyperliquid-candles?symbol=BTC&interval=1d&count=${count}`);
}
