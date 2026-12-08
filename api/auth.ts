/**
 * Single-password auth flow.
 *
 *   POST   /api/auth   { password }   → 200 + sets cookie / 401 wrong password
 *   GET    /api/auth                  → 200 if cookie valid / 401 otherwise
 *   DELETE /api/auth                  → 200 + clears cookie
 */

import type { VercelRequest, VercelResponse } from './_lib/http.js';
import {
  clearAuthCookie,
  expectedPassword,
  makeToken,
  readCookie,
  setAuthCookie,
  verifyToken,
} from './_lib/auth.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'GET') {
    if (verifyToken(readCookie(req))) {
      res.status(200).json({ authenticated: true });
    } else {
      res.status(401).json({ authenticated: false });
    }
    return;
  }

  if (req.method === 'POST') {
    const expected = expectedPassword();
    if (!expected) {
      res.status(500).json({ error: 'AUTH_PASSWORD not configured' });
      return;
    }
    const supplied = (req.body && typeof req.body === 'object' && typeof (req.body as { password?: unknown }).password === 'string')
      ? (req.body as { password: string }).password
      : null;
    if (!supplied || supplied !== expected) {
      res.status(401).json({ error: 'Wrong password' });
      return;
    }
    try {
      setAuthCookie(res, makeToken());
      res.status(200).json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: (err instanceof Error ? err.message : String(err)) ?? 'token signing failed' });
    }
    return;
  }

  if (req.method === 'DELETE') {
    clearAuthCookie(res);
    res.status(200).json({ ok: true });
    return;
  }

  res.status(405).json({ error: 'Method not allowed' });
}
