/**
 * Server-side proxy for OANDA candle data.
 * Keeps the OANDA API token server-side (no VITE_ prefix).
 *
 * GET /api/oanda-candles?symbol=SPX500USD&granularity=H4&count=500
 */

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAuth } from './_lib/auth.js';
import { errorMessage } from './_lib/supabase.js';

// The journal benchmarks against the S&P 500 only.
const ALLOWED_SYMBOLS: Record<string, string> = {
  SPX500USD: 'SPX500_USD',
};

const ALLOWED_GRANULARITIES = new Set([
  'M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'D',
]);

interface OandaCandle {
  time: string;
  mid: { o: string; h: string; l: string; c: string };
  volume: number;
  complete: boolean;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Signed-in users only: the OANDA token and Hyperliquid rate limit are not a public proxy.
  if (!requireAuth(req, res)) return;

  const symbol = req.query.symbol as string | undefined;
  const granularity = req.query.granularity as string | undefined;
  const count = req.query.count as string | undefined;

  if (!symbol || !ALLOWED_SYMBOLS[symbol]) {
    res.status(400).json({ error: `Invalid symbol. Allowed: ${Object.keys(ALLOWED_SYMBOLS).join(', ')}` });
    return;
  }

  if (!granularity || !ALLOWED_GRANULARITIES.has(granularity)) {
    res.status(400).json({ error: `Invalid granularity. Allowed: ${[...ALLOWED_GRANULARITIES].join(', ')}` });
    return;
  }

  const apiToken = process.env.OANDA_API_TOKEN;
  if (!apiToken) {
    res.status(500).json({ error: 'OANDA_API_TOKEN not configured' });
    return;
  }

  const oandaSymbol = ALLOWED_SYMBOLS[symbol];
  const candleCount = Math.min(Math.max(parseInt(count || '500', 10) || 500, 1), 5000);

  const url = `https://api-fxpractice.oanda.com/v3/instruments/${oandaSymbol}/candles?granularity=${granularity}&count=${candleCount}&price=M`;

  try {
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      res.status(response.status).json({ error: `OANDA API error: ${errorText}` });
      return;
    }

    const data = (await response.json()) as { candles: OandaCandle[] };

    // Transform to Candle[] format
    const candles = data.candles.map((c) => ({
      time: new Date(c.time).getTime(),
      open: parseFloat(c.mid.o),
      high: parseFloat(c.mid.h),
      low: parseFloat(c.mid.l),
      close: parseFloat(c.mid.c),
      volume: c.volume,
    }));

    // Per-browser cache only: responses sit behind the login.
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.status(200).json({ candles });
  } catch (error) {
    console.error('[oanda-candles] Error:', error);
    res.status(500).json({ error: errorMessage(error) });
  }
}
