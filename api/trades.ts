/**
 * Trade journal CRUD backed by Supabase.
 *
 * GET    /api/trades?from=YYYY-MM-DD&to=YYYY-MM-DD  → { trades: Trade[] }
 * POST   /api/trades                                → body: trade fields, returns created row
 * PATCH  /api/trades?id=<uuid>                      → body: partial trade fields
 * DELETE /api/trades?id=<uuid>                      → { ok: true }
 * DELETE /api/trades?account=<id>&confirm=<id>     → { ok: true, deleted: n }  (every trade on one account;
 *                                                    confirm must repeat the id, used by Settings > Delete permanently)
 *
 * Single-user model: every row is pinned to user_id='default'. The Supabase
 * anon key never leaves the server. Schema: supabase/schema.sql.
 */

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAuth } from './_lib/auth.js';
import { errorMessage, supabaseConfig, USER_ID } from './_lib/supabase.js';

// Accounts are user-defined (stored in journal settings). A trade's account is
// that account's stable id: lower-case letters, digits and dashes.
const ACCOUNT_ID_RE = /^[a-z0-9][a-z0-9-]{0,39}$/;
const TRADE_TYPES = new Set(['scalp', 'swing']);
const DIRECTIONS = new Set(['long', 'short']);
const RESULTS = new Set(['win', 'loss', 'be']);

// Whitelist of writable columns. user_id and timestamps are server-controlled.
const WRITABLE_COLUMNS = [
  'trade_date',
  'account',
  'asset',
  'trade_num',
  'trade_type',
  'direction',
  'result',
  'followed_rules',
  'risk_usd',
  'pnl_usd',
  'notes',
  'position_open',
  'close_pct',
  // Optional detail (supabase/migrations/2026-12-06-trade-details.sql)
  'setup',
  'demons',
  'entry_price',
  'stop_price',
  'exit_price',
  'chart_url',
  'emotion',
  'fees_usd',
] as const;

const OPTIONAL_COLUMNS = new Set<string>([
  'trade_num', 'notes', 'followed_rules', 'position_open', 'close_pct',
  'setup', 'demons', 'entry_price', 'stop_price', 'exit_price', 'chart_url', 'emotion', 'fees_usd',
]);

const DEMON_KEYS = new Set([
  'poor_risk_reward', 'entered_too_soon', 'entered_too_late', 'exited_too_soon', 'exited_too_late',
  'trade_not_in_plan', 'didnt_take_planned', 'bet_too_large', 'bet_too_small',
]);
const EMOTIONS = new Set(['calm', 'confident', 'impatient', 'fomo', 'fearful', 'revenge', 'tired', 'bored']);

type WritableColumn = (typeof WRITABLE_COLUMNS)[number];

interface TradeInput {
  trade_date?: string;
  account?: string;
  asset?: string;
  trade_num?: number | null;
  trade_type?: string;
  direction?: string;
  result?: string;
  followed_rules?: boolean;
  risk_usd?: number;
  pnl_usd?: number;
  notes?: string | null;
  position_open?: boolean;
  close_pct?: number | null;
  setup?: string | null;
  demons?: string[] | null;
  entry_price?: number | null;
  stop_price?: number | null;
  exit_price?: number | null;
  chart_url?: string | null;
  emotion?: string | null;
  fees_usd?: number | null;
}

function isIsoDate(s: unknown): s is string {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
}

function isUuid(s: unknown): s is string {
  return typeof s === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
}

class ValidationError extends Error {}

/** Turn a missing-column error into an actionable message. */
function supabaseError(text: string): string {
  if (text.includes('PGRST204') || /column .* does not exist/i.test(text)) {
    return 'Trade details need a one-time database update: run supabase/migrations/2026-12-06-trade-details.sql in the Supabase SQL editor.';
  }
  return `Supabase error: ${text}`;
}

function validateAndPick(input: TradeInput, requireAll: boolean): Record<string, unknown> {
  const row: Record<string, unknown> = {};

  for (const col of WRITABLE_COLUMNS) {
    const v = (input as Record<WritableColumn, unknown>)[col];
    if (v === undefined) {
      if (requireAll && !OPTIONAL_COLUMNS.has(col)) {
        throw new ValidationError(`Missing required field: ${col}`);
      }
      continue;
    }

    switch (col) {
      case 'trade_date':
        if (!isIsoDate(v)) throw new ValidationError('trade_date must be YYYY-MM-DD');
        break;
      case 'account':
        if (typeof v !== 'string' || !ACCOUNT_ID_RE.test(v)) throw new ValidationError('account must be an account id (lower-case letters, digits, dashes)');
        break;
      case 'asset':
        if (typeof v !== 'string' || v.length === 0 || v.length > 32) throw new ValidationError('asset must be a non-empty string ≤32 chars');
        break;
      case 'trade_num':
        if (v !== null && (typeof v !== 'number' || !Number.isInteger(v) || v < 0)) {
          throw new ValidationError('trade_num must be a non-negative integer or null');
        }
        break;
      case 'trade_type':
        if (typeof v !== 'string' || !TRADE_TYPES.has(v)) throw new ValidationError(`trade_type must be one of ${[...TRADE_TYPES].join(', ')}`);
        break;
      case 'direction':
        if (typeof v !== 'string' || !DIRECTIONS.has(v)) throw new ValidationError(`direction must be one of ${[...DIRECTIONS].join(', ')}`);
        break;
      case 'result':
        if (typeof v !== 'string' || !RESULTS.has(v)) throw new ValidationError(`result must be one of ${[...RESULTS].join(', ')}`);
        break;
      case 'followed_rules':
        if (typeof v !== 'boolean') throw new ValidationError('followed_rules must be boolean');
        break;
      case 'risk_usd':
      case 'pnl_usd':
        if (typeof v !== 'number' || !Number.isFinite(v)) throw new ValidationError(`${col} must be a finite number`);
        break;
      case 'notes':
        if (v !== null && (typeof v !== 'string' || v.length > 2000)) {
          throw new ValidationError('notes must be a string ≤2000 chars or null');
        }
        break;
      case 'position_open':
        if (typeof v !== 'boolean') throw new ValidationError('position_open must be boolean');
        break;
      case 'close_pct':
        if (v !== null && (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 100)) {
          throw new ValidationError('close_pct must be a number 0–100 or null');
        }
        break;
      case 'setup':
        if (v !== null && (typeof v !== 'string' || v.trim().length === 0 || v.length > 40)) {
          throw new ValidationError('setup must be a non-empty string ≤40 chars or null');
        }
        break;
      case 'demons':
        if (v !== null && (!Array.isArray(v) || v.length > DEMON_KEYS.size || new Set(v).size !== v.length ||
            !v.every((d) => typeof d === 'string' && DEMON_KEYS.has(d)))) {
          throw new ValidationError('demons must be a list of known demon keys or null');
        }
        break;
      case 'entry_price':
      case 'stop_price':
      case 'exit_price':
        if (v !== null && (typeof v !== 'number' || !Number.isFinite(v) || v <= 0)) {
          throw new ValidationError(`${col} must be a positive number or null`);
        }
        break;
      case 'chart_url':
        if (v !== null && (typeof v !== 'string' || v.length > 500 || !/^https?:\/\/\S+$/i.test(v))) {
          throw new ValidationError('chart_url must be an http(s) link ≤500 chars or null');
        }
        break;
      case 'emotion':
        if (v !== null && (typeof v !== 'string' || !EMOTIONS.has(v))) {
          throw new ValidationError(`emotion must be one of ${[...EMOTIONS].join(', ')} or null`);
        }
        break;
      case 'fees_usd':
        if (v !== null && (typeof v !== 'number' || !Number.isFinite(v) || v < 0)) {
          throw new ValidationError('fees_usd must be 0 or more, or null');
        }
        break;
    }

    row[col] = v;
  }

  return row;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {

  if (!requireAuth(req, res)) return;

  const db = supabaseConfig();
  if (!db) {
    res.status(500).json({ error: 'Supabase env vars not configured' });
    return;
  }
  const { url, headers: baseHeaders } = db;

  try {
    if (req.method === 'GET') {
      const from = req.query.from as string | undefined;
      const to = req.query.to as string | undefined;
      if (from && !isIsoDate(from)) {
        res.status(400).json({ error: 'from must be YYYY-MM-DD' });
        return;
      }
      if (to && !isIsoDate(to)) {
        res.status(400).json({ error: 'to must be YYYY-MM-DD' });
        return;
      }

      const params = new URLSearchParams();
      params.set('select', '*');
      params.set('user_id', `eq.${USER_ID}`);
      if (from) params.append('trade_date', `gte.${from}`);
      if (to) params.append('trade_date', `lte.${to}`);
      params.set('order', 'trade_date.desc,created_at.desc');

      const upstream = await fetch(`${url}/rest/v1/trades?${params}`, { headers: baseHeaders });
      if (!upstream.ok) {
        const text = await upstream.text();
        res.status(upstream.status).json({ error: supabaseError(text) });
        return;
      }
      const trades = await upstream.json();
      res.status(200).json({ trades });
      return;
    }

    if (req.method === 'POST') {
      const row = validateAndPick((req.body || {}) as TradeInput, true);
      // Optional client id: restoring a backup keeps ids, so it never duplicates a trade.
      const id = (req.body as { id?: unknown } | undefined)?.id;
      if (id !== undefined && !isUuid(id)) {
        res.status(400).json({ error: 'id must be a uuid' });
        return;
      }
      const upstream = await fetch(`${url}/rest/v1/trades`, {
        method: 'POST',
        headers: { ...baseHeaders, Prefer: 'return=representation' },
        body: JSON.stringify({ ...row, ...(id ? { id } : {}), user_id: USER_ID }),
      });
      if (!upstream.ok) {
        const text = await upstream.text();
        res.status(upstream.status).json({ error: supabaseError(text) });
        return;
      }
      const rows = (await upstream.json()) as unknown[];
      res.status(200).json({ trade: rows[0] ?? null });
      return;
    }

    if (req.method === 'PATCH') {
      const id = req.query.id as string | undefined;
      if (!isUuid(id)) {
        res.status(400).json({ error: 'id (uuid) is required' });
        return;
      }
      const row = validateAndPick((req.body || {}) as TradeInput, false);
      if (Object.keys(row).length === 0) {
        res.status(400).json({ error: 'No updatable fields supplied' });
        return;
      }
      const upstream = await fetch(
        `${url}/rest/v1/trades?id=eq.${id}&user_id=eq.${USER_ID}`,
        {
          method: 'PATCH',
          headers: { ...baseHeaders, Prefer: 'return=representation' },
          body: JSON.stringify({ ...row, updated_at: new Date().toISOString() }),
        }
      );
      if (!upstream.ok) {
        const text = await upstream.text();
        res.status(upstream.status).json({ error: supabaseError(text) });
        return;
      }
      const rows = (await upstream.json()) as unknown[];
      res.status(200).json({ trade: rows[0] ?? null });
      return;
    }

    if (req.method === 'DELETE' && req.query.account !== undefined) {
      const account = req.query.account as string;
      if (typeof account !== 'string' || !ACCOUNT_ID_RE.test(account) || req.query.confirm !== account) {
        res.status(400).json({ error: 'account and a matching confirm are required' });
        return;
      }
      const upstream = await fetch(
        `${url}/rest/v1/trades?account=eq.${encodeURIComponent(account)}&user_id=eq.${USER_ID}&select=id`,
        { method: 'DELETE', headers: { ...baseHeaders, Prefer: 'return=representation' } }
      );
      if (!upstream.ok) {
        const text = await upstream.text();
        res.status(upstream.status).json({ error: supabaseError(text) });
        return;
      }
      const rows = (await upstream.json()) as unknown[];
      res.status(200).json({ ok: true, deleted: rows.length });
      return;
    }

    if (req.method === 'DELETE') {
      const id = req.query.id as string | undefined;
      if (!isUuid(id)) {
        res.status(400).json({ error: 'id (uuid) is required' });
        return;
      }
      const upstream = await fetch(
        `${url}/rest/v1/trades?id=eq.${id}&user_id=eq.${USER_ID}`,
        { method: 'DELETE', headers: baseHeaders }
      );
      if (!upstream.ok) {
        const text = await upstream.text();
        res.status(upstream.status).json({ error: supabaseError(text) });
        return;
      }
      res.status(200).json({ ok: true });
      return;
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (error) {
    if (error instanceof ValidationError) {
      res.status(400).json({ error: errorMessage(error) });
      return;
    }
    res.status(500).json({ error: errorMessage(error) });
  }
}
