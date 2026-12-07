/**
 * Daily S&P 500 closes. Shared by the /api/spx-candles function and the
 * local setup's built-in server (vite.config.ts), so every setup gets the
 * same data without a key.
 */

export interface SpxCandle { time: number; close: number }

interface OandaCandle { time: string; mid: { c: string } }

interface YahooChart {
  chart?: {
    result?: Array<{ timestamp?: number[]; indicators?: { quote?: Array<{ close?: Array<number | null> }> } }>;
    error?: { description?: string } | null;
  };
}

// OANDA daily candles open at 17:00 New York; the client adds 12h to land on
// the close date, so their open time is passed through unchanged.
export async function spxFromOanda(token: string, count: number): Promise<SpxCandle[]> {
  const url = `https://api-fxpractice.oanda.com/v3/instruments/SPX500_USD/candles?granularity=D&count=${count}&price=M`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`OANDA ${res.status}: ${await res.text()}`);
  const data = (await res.json()) as { candles: OandaCandle[] };
  return data.candles.map((c) => ({ time: new Date(c.time).getTime(), close: parseFloat(c.mid.c) }));
}

// Yahoo Finance (^GSPC): no key, but unofficial, so it can change or rate
// limit without notice. Yahoo stamps each daily bar at the US open; normalize
// to 00:00 UTC of that trading date so the client's +12h stays on that date.
export async function spxFromYahoo(count: number): Promise<SpxCandle[]> {
  const period2 = Math.floor(Date.now() / 1000);
  const period1 = period2 - Math.ceil(count * 1.5) * 86_400; // count is trading days; pad for weekends
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/%5EGSPC?interval=1d&period1=${period1}&period2=${period2}`;
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; pq-journal)' } });
  if (!res.ok) throw new Error(`Yahoo Finance ${res.status}`);
  const data = (await res.json()) as YahooChart;
  const result = data.chart?.result?.[0];
  if (!result?.timestamp) throw new Error(data.chart?.error?.description ?? 'Yahoo Finance returned no data');
  const closes = result.indicators?.quote?.[0]?.close ?? [];
  const out: SpxCandle[] = [];
  result.timestamp.forEach((ts, i) => {
    const close = closes[i];
    if (close == null || !Number.isFinite(close)) return;
    const d = new Date(ts * 1000);
    out.push({ time: Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()), close });
  });
  return out;
}

export function parseCount(raw: unknown): number {
  return Math.min(Math.max(parseInt(typeof raw === 'string' ? raw : '500', 10) || 500, 1), 5000);
}
