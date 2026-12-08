/**
 * Server-side proxy for Hyperliquid mainnet perp candle data.
 *
 * GET /api/hyperliquid-candles?symbol=BTC&interval=1d&count=30
 *
 * The public info endpoint has a 1200 weight/min rate limit; CDN cache
 * softens dashboard polling.
 */

import type { VercelRequest, VercelResponse } from './_lib/http.js';
import { requireAuth } from './_lib/auth.js';
import { errorMessage } from './_lib/supabase.js';

const HYPERLIQUID_INFO_URL = 'https://api.hyperliquid.xyz/info';

const ALLOWED_INTERVALS = new Set([
  '1m', '5m', '15m', '30m', '1h', '4h', '12h', '1d', '1w',
]);

const INTERVAL_MS: Record<string, number> = {
  '1m': 60_000,
  '5m': 5 * 60_000,
  '15m': 15 * 60_000,
  '30m': 30 * 60_000,
  '1h': 60 * 60_000,
  '4h': 4 * 60 * 60_000,
  '12h': 12 * 60 * 60_000,
  '1d': 24 * 60 * 60_000,
  '1w': 7 * 24 * 60 * 60_000,
};

interface HyperliquidCandle {
  t: number; T: number; s: string; i: string;
  o: string; c: string; h: string; l: string;
  v: string; n: number;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Signed-in users only: the OANDA token and Hyperliquid rate limit are not a public proxy.
  if (!requireAuth(req, res)) return;

  const symbolRaw = (req.query.symbol as string | undefined);
  const interval = req.query.interval as string | undefined;
  const count = req.query.count as string | undefined;

  // Allow lowercase k-prefix (kPEPE, kSHIB) used by Hyperliquid for 1000x-scaled tokens.
  if (!symbolRaw || !/^[A-Za-z0-9]{1,12}$/.test(symbolRaw)) {
    res.status(400).json({ error: 'Invalid symbol — must be 1-12 alphanumeric chars' });
    return;
  }
  const symbol = symbolRaw;

  if (!interval || !ALLOWED_INTERVALS.has(interval)) {
    res.status(400).json({ error: `Invalid interval. Allowed: ${[...ALLOWED_INTERVALS].join(', ')}` });
    return;
  }

  const candleCount = Math.min(Math.max(parseInt(count || '500', 10) || 500, 1), 5000);
  const now = Date.now();
  const startTime = now - candleCount * INTERVAL_MS[interval];

  const body = {
    type: 'candleSnapshot',
    req: { coin: symbol, interval, startTime, endTime: now },
  };

  try {
    const upstream = await fetch(HYPERLIQUID_INFO_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!upstream.ok) {
      const errorText = await upstream.text();
      res.status(upstream.status).json({ error: `Hyperliquid API error: ${errorText}` });
      return;
    }

    const raw = (await upstream.json()) as HyperliquidCandle[];

    const candles = raw.map((c) => ({
      time: c.t,
      open: parseFloat(c.o),
      high: parseFloat(c.h),
      low: parseFloat(c.l),
      close: parseFloat(c.c),
      volume: parseFloat(c.v),
    }));

    res.setHeader('Cache-Control', 'private, max-age=300');
    res.status(200).json({ candles });
  } catch (error) {
    console.error('[hyperliquid-candles] Error:', error);
    res.status(500).json({ error: errorMessage(error) });
  }
}
