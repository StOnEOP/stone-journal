/**
 * Daily S&P 500 closes for the benchmark.
 *
 * GET /api/spx-candles?count=500
 *
 * Uses OANDA (SPX500_USD) when OANDA_API_TOKEN is set. Otherwise falls back to
 * Yahoo Finance (^GSPC), which needs no key but is an unofficial endpoint and
 * can change or rate limit without notice. Both return the same shape.
 */

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAuth } from './_lib/auth.js';
import { errorMessage } from './_lib/supabase.js';

interface Candle { time: number; close: number }

interface OandaCandle {
  time: string;
  mid: { c: string };
}

interface YahooChart {
  chart?: {
    result?: Array<{ timestamp?: number[]; indicators?: { quote?: Array<{ close?: Array<number | null> }> } }>;
    error?: { description?: string } | null;
  };
}

// OANDA daily candles open at 17:00 New York; the client adds 12h to land on
// the close date, so their open time is passed through unchanged.
async function fromOanda(token: string, count: number): Promise<Candle[]> {
  const url = `https://api-fxpractice.oanda.com/v3/instruments/SPX500_USD/candles?granularity=D&count=${count}&price=M`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`OANDA ${res.status}: ${await res.text()}`);
  const data = (await res.json()) as { candles: OandaCandle[] };
  return data.candles.map((c) => ({ time: new Date(c.time).getTime(), close: parseFloat(c.mid.c) }));
}

// Yahoo stamps each daily bar at the US open. Normalize to 00:00 UTC of that
// trading date so the client's +12h lands on the same date.
async function fromYahoo(count: number): Promise<Candle[]> {
  const period2 = Math.floor(Date.now() / 1000);
  const period1 = period2 - Math.ceil(count * 1.5) * 86_400; // count is trading days; pad for weekends
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/%5EGSPC?interval=1d&period1=${period1}&period2=${period2}`;
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; pq-journal)' } });
  if (!res.ok) throw new Error(`Yahoo Finance ${res.status}`);
  const data = (await res.json()) as YahooChart;
  const result = data.chart?.result?.[0];
  if (!result?.timestamp) throw new Error(data.chart?.error?.description ?? 'Yahoo Finance returned no data');
  const closes = result.indicators?.quote?.[0]?.close ?? [];
  const out: Candle[] = [];
  result.timestamp.forEach((ts, i) => {
    const close = closes[i];
    if (close == null || !Number.isFinite(close)) return;
    const d = new Date(ts * 1000);
    out.push({ time: Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()), close });
  });
  return out;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Signed-in users only: not a public proxy.
  if (!requireAuth(req, res)) return;

  const count = Math.min(Math.max(parseInt((req.query.count as string) || '500', 10) || 500, 1), 5000);
  const token = process.env.OANDA_API_TOKEN;

  try {
    const candles = token ? await fromOanda(token, count) : await fromYahoo(count);
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.status(200).json({ candles, source: token ? 'oanda' : 'yahoo' });
  } catch (error) {
    console.error('[spx-candles] Error:', error);
    res.status(502).json({ error: errorMessage(error) });
  }
}
