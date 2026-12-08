/**
 * Daily S&P 500 closes for the benchmark.
 *
 * GET /api/spx-candles?count=500
 *
 * Uses OANDA (SPX500_USD) when OANDA_API_TOKEN is set, otherwise Yahoo Finance
 * with no key. See _lib/spx.ts.
 */

import type { VercelRequest, VercelResponse } from './_lib/http.js';
import { requireAuth } from './_lib/auth.js';
import { errorMessage } from './_lib/supabase.js';
import { parseCount, spxFromOanda, spxFromYahoo } from './_lib/spx.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Synced setups require sign-in so this isn't an open proxy on your domain.
  // The local setup on Vercel has no sign-in; it only serves public index prices.
  const local = process.env.PQ_PUBLIC_LOCAL === 'true';
  if (!local && !requireAuth(req, res)) return;

  const count = parseCount(req.query.count);
  // Never spend an OANDA token on an endpoint with no sign-in.
  const token = local ? undefined : process.env.OANDA_API_TOKEN;

  try {
    const candles = token ? await spxFromOanda(token, count) : await spxFromYahoo(count);
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.status(200).json({ candles, source: token ? 'oanda' : 'yahoo' });
  } catch (error) {
    console.error('[spx-candles] Error:', error);
    res.status(502).json({ error: errorMessage(error) });
  }
}
