/**
 * Board server: hosts the journal the way Vercel does, with no framework.
 *
 * - /api/<name> runs the default export of <apiDir>/<name>.js (never _lib),
 *   with Vercel's req.query, req.cookies, JSON req.body and res.status/json/send.
 * - Everything else is a file from distDir; / is index.html.
 * - The headers block of vercel.json is applied to every response.
 * - fetch calls to ${SUPABASE_URL}/rest/v1/... go to ${SUPABASE_URL}/...,
 *   because the board's PostgREST serves its API at its root.
 *
 * Running this file starts the server on port 3000. It expects the compiled
 * layout of the board image: <root>/api, <root>/deploy/board/server.js,
 * <root>/dist and <root>/vercel.json.
 */

import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { VercelRequest, VercelResponse } from '../../api/_lib/http.js';
import { supabaseConfig } from '../../api/_lib/supabase.js';

interface HeaderRule {
  source: string;
  headers: { key: string; value: string }[];
}

export interface VercelConfig {
  headers?: HeaderRule[];
}

export interface ServerOptions {
  /** Folder of compiled handlers: <name>.js per route, plus _lib. */
  apiDir: string;
  /** The built frontend. */
  distDir: string;
  /** Parsed vercel.json. */
  vercelConfig: VercelConfig;
  /** Defaults to 3000; 0 picks a free port. */
  port?: number;
}

type Handler = (req: VercelRequest, res: VercelResponse) => unknown;

const BODY_LIMIT = 4_500_000; // Vercel's request body limit, 4.5 MB
const SUPPORTED_SOURCE = '/(.*)';

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

/** The headers every response gets. Throws on a rule the board can't apply. */
function globalHeaders(config: VercelConfig): [string, string][] {
  const rules = config.headers ?? [];
  for (const rule of rules) {
    if (rule.source !== SUPPORTED_SOURCE) {
      throw new Error(
        `vercel.json header source "${rule.source}" is not supported by the board server; only "${SUPPORTED_SOURCE}" is.`,
      );
    }
  }
  return rules.flatMap((rule) => rule.headers.map(({ key, value }): [string, string] => [key, value]));
}

let fetchRewritten = false;

/**
 * Send ${SUPABASE_URL}/rest/v1/... to ${SUPABASE_URL}/..., the PostgREST root.
 * This wraps fetch for the whole process on purpose (ADR 0001): the handlers
 * call fetch directly and stay unchanged from upstream.
 */
function rewriteRestFetch(): void {
  if (fetchRewritten) return;
  fetchRewritten = true;
  const realFetch = globalThis.fetch;
  globalThis.fetch = (input, init) => {
    const db = supabaseConfig();
    const href = input instanceof Request ? input.url : String(input);
    const prefix = db && `${db.url}/rest/v1/`;
    if (!prefix || !href.startsWith(prefix)) return realFetch(input, init);
    const target = `${db.url}/${href.slice(prefix.length)}`;
    if (!(input instanceof Request)) return realFetch(target, init);
    const { method, headers, body, signal, redirect } = input;
    // A Request body is a stream, which Node only sends with duplex: 'half'.
    return realFetch(new Request(target, { method, headers, body, signal, redirect, duplex: 'half' }), init);
  };
}

function parseQuery(url: URL): VercelRequest['query'] {
  const query: VercelRequest['query'] = {};
  for (const key of new Set(url.searchParams.keys())) {
    const values = url.searchParams.getAll(key);
    query[key] = values.length === 1 ? values[0] : values;
  }
  return query;
}

function parseCookies(header: string | undefined): VercelRequest['cookies'] {
  const cookies: VercelRequest['cookies'] = {};
  for (const part of (header ?? '').split(';')) {
    const eq = part.indexOf('=');
    if (eq < 0) continue;
    const name = part.slice(0, eq).trim();
    if (!name || name in cookies) continue;
    const raw = part.slice(eq + 1).trim();
    try {
      cookies[name] = decodeURIComponent(raw);
    } catch {
      cookies[name] = raw;
    }
  }
  return cookies;
}

async function readBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > BODY_LIMIT) throw new HttpError(413, 'Request body too large');
    chunks.push(chunk);
  }
  if (size === 0) return undefined;
  const text = Buffer.concat(chunks).toString('utf8');
  if (!/^application\/json\b/i.test(req.headers['content-type'] ?? '')) return text;
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, 'Invalid JSON body');
  }
}

function asVercelResponse(res: ServerResponse): VercelResponse {
  const vres = res as VercelResponse;
  vres.status = (code) => {
    vres.statusCode = code;
    return vres;
  };
  vres.json = (body) => {
    endJson(vres, body);
    return vres;
  };
  // Strings and Buffers, as Vercel sends them; anything else goes out as JSON.
  vres.send = (body) => {
    if (typeof body !== 'string' && !Buffer.isBuffer(body)) return vres.json(body);
    const type = typeof body === 'string' ? 'text/html; charset=utf-8' : 'application/octet-stream';
    if (!vres.hasHeader('Content-Type')) vres.setHeader('Content-Type', type);
    vres.end(body);
    return vres;
  };
  return vres;
}

function endJson(res: ServerResponse, body: unknown): void {
  if (!res.hasHeader('Content-Type')) res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

function sendError(res: ServerResponse, status: number, message: string): void {
  if (res.headersSent) {
    res.end();
    return;
  }
  res.statusCode = status;
  res.removeHeader('Content-Type');
  endJson(res, { error: message });
}

/** A path segment with its %-escapes decoded; a malformed escape is a 400. */
function decodePath(path: string): string {
  try {
    return decodeURIComponent(path);
  } catch {
    throw new HttpError(400, 'Malformed URL');
  }
}

async function loadHandler(apiDir: string, name: string): Promise<Handler | null> {
  // Same rule as Vercel: underscore-prefixed paths are never routes.
  if (!/^[A-Za-z0-9][\w-]*$/.test(name)) return null;
  const file = join(apiDir, `${name}.js`);
  try {
    if (!(await stat(file)).isFile()) return null;
  } catch {
    return null;
  }
  const mod = (await import(pathToFileURL(file).href)) as { default?: unknown };
  return typeof mod.default === 'function' ? (mod.default as Handler) : null;
}

async function runApi(apiDir: string, name: string, url: URL, req: IncomingMessage, res: ServerResponse) {
  const handler = await loadHandler(apiDir, name);
  if (!handler) return sendError(res, 404, 'Not found');
  const vreq = req as VercelRequest;
  vreq.query = parseQuery(url);
  vreq.cookies = parseCookies(req.headers.cookie);
  vreq.body = await readBody(req);
  await handler(vreq, asVercelResponse(res));
}

async function serveStatic(distDir: string, pathname: string, req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return sendError(res, 405, 'Method not allowed');
  const root = resolve(distDir);
  const file = resolve(root, `.${pathname === '/' ? '/index.html' : pathname}`);
  if (file !== root && !file.startsWith(root + sep)) return sendError(res, 404, 'Not found');
  let body: Buffer;
  try {
    body = await readFile(file);
  } catch {
    return sendError(res, 404, 'Not found');
  }
  res.setHeader('Content-Type', CONTENT_TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream');
  res.setHeader('Content-Length', body.length);
  res.end(req.method === 'HEAD' ? undefined : body);
}

/** Start the board server. Resolves once it is listening. */
export async function startServer({ apiDir, distDir, vercelConfig, port = 3000 }: ServerOptions): Promise<Server> {
  const headers = globalHeaders(vercelConfig);
  rewriteRestFetch();

  const server = createServer(async (req, res) => {
    for (const [key, value] of headers) res.setHeader(key, value);
    try {
      const url = new URL(req.url ?? '/', 'http://board');
      const api = /^\/api\/([^/]+)\/?$/.exec(url.pathname);
      if (api) await runApi(apiDir, decodePath(api[1]), url, req, res);
      else if (url.pathname === '/api' || url.pathname.startsWith('/api/')) sendError(res, 404, 'Not found');
      else await serveStatic(distDir, decodePath(url.pathname), req, res);
    } catch (err) {
      if (err instanceof HttpError) return sendError(res, err.status, err.message);
      console.error(err);
      sendError(res, 500, 'Internal server error');
    }
  });

  await new Promise<void>((ready, fail) => {
    server.once('error', fail);
    server.listen(port, () => {
      server.off('error', fail);
      ready();
    });
  });
  return server;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(fileURLToPath(import.meta.url), '../../..');
  const server = await startServer({
    apiDir: join(root, 'api'),
    distDir: join(root, 'dist'),
    vercelConfig: JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8')) as VercelConfig,
  });
  console.log(`Board server listening on port ${(server.address() as { port: number }).port}`);
}
