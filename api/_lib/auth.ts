/**
 * Single-password auth helpers.
 *
 * Every data endpoint (trades, settings, candles) calls requireAuth(req, res)
 * to enforce a password gate. The login flow lives in api/auth.ts.
 *
 * Cookie format: `auth=<timestamp>.<HMAC-SHA256(timestamp, AUTH_SECRET)>`.
 * HMAC prevents forgery; timestamp lets us expire the cookie server-side.
 *
 * Lives under api/_lib: Vercel does not turn underscore-prefixed paths into routes.
 */

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createHmac, timingSafeEqual } from 'crypto';

const COOKIE_NAME = 'auth';
const MAX_AGE_SECONDS = 30 * 24 * 60 * 60; // 30 days

function secret(): string | null {
  return process.env.AUTH_SECRET || null;
}

export function expectedPassword(): string | null {
  return process.env.AUTH_PASSWORD || null;
}

export function makeToken(): string {
  const s = secret();
  if (!s) throw new Error('AUTH_SECRET not configured');
  const ts = Date.now();
  const sig = createHmac('sha256', s).update(String(ts)).digest('hex');
  return `${ts}.${sig}`;
}

export function verifyToken(token: string | null | undefined): boolean {
  if (!token) return false;
  const s = secret();
  if (!s) return false;
  const [tsStr, sig] = token.split('.');
  if (!tsStr || !sig) return false;
  const ts = Number.parseInt(tsStr, 10);
  if (!Number.isFinite(ts)) return false;
  if (Date.now() - ts > MAX_AGE_SECONDS * 1000) return false;
  const expected = createHmac('sha256', s).update(tsStr).digest('hex');
  // Constant-time compare; both buffers must be the same length.
  let sigBuf: Buffer;
  let expBuf: Buffer;
  try {
    sigBuf = Buffer.from(sig, 'hex');
    expBuf = Buffer.from(expected, 'hex');
  } catch {
    return false;
  }
  if (sigBuf.length !== expBuf.length) return false;
  return timingSafeEqual(sigBuf, expBuf);
}

export function readCookie(req: VercelRequest): string | null {
  const header = req.headers.cookie;
  if (!header) return null;
  const parts = header.split(';').map((p) => p.trim());
  for (const part of parts) {
    if (part.startsWith(`${COOKIE_NAME}=`)) return part.slice(COOKIE_NAME.length + 1);
  }
  return null;
}

export function setAuthCookie(res: VercelResponse, token: string): void {
  res.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${MAX_AGE_SECONDS}; Secure`
  );
}

export function clearAuthCookie(res: VercelResponse): void {
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0; Secure`);
}

/**
 * Returns true if the request is authenticated. If not, sends 401 and returns false.
 * Caller should `return` immediately when this returns false.
 */
export function requireAuth(req: VercelRequest, res: VercelResponse): boolean {
  if (!verifyToken(readCookie(req))) {
    res.status(401).json({ error: 'Unauthorized' });
    return false;
  }
  return true;
}

// Default handler so Vercel doesn't choke; this URL is never used in flows.
export default function handler(_req: VercelRequest, res: VercelResponse) {
  res.status(405).json({ error: 'Not a public endpoint' });
}
