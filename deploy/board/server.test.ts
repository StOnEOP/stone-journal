import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, test } from 'vitest';
import type * as BoardServer from './server.js';

type VercelConfig = BoardServer.VercelConfig;
// Run the compiled server, as the board image does (built by compile.ts), typed from its source.
const compiled = new URL('./build/deploy/board/server.js', import.meta.url).href;
const { startServer } = (await import(compiled)) as typeof BoardServer;

const repo = join(import.meta.dirname, '../..');
const apiDir = join(import.meta.dirname, 'build/api');
const distDir = mkdtempSync(join(tmpdir(), 'board-dist-'));
writeFileSync(join(distDir, 'index.html'), '<!doctype html><title>journal</title>');
const vercelConfig = JSON.parse(readFileSync(join(repo, 'vercel.json'), 'utf8')) as Required<VercelConfig>;

const servers: Server[] = [];
afterEach(async () => {
  await Promise.all(servers.splice(0).map((s) => new Promise((r) => s.close(r))));
});

/** Track the server for cleanup and return its base URL, listening first if it isn't yet. */
async function listen(server: Server): Promise<string> {
  servers.push(server);
  if (!server.listening) await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

test('a trades request reaches PostgREST at its root and the rows come back', async () => {
  const seen: string[] = [];
  const postgrestUrl = await listen(
    createServer((req, res) => {
      seen.push(req.url ?? '');
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify([{ id: 't1', asset: 'BTC' }]));
    }),
  );
  process.env.SUPABASE_URL = postgrestUrl;
  process.env.SUPABASE_ANON_KEY = 'board-local';
  process.env.AUTH_PASSWORD = 'pw';
  process.env.AUTH_SECRET = 'secret';

  const base = await listen(await startServer({ apiDir, distDir, vercelConfig, port: 0 }));

  const login = await fetch(`${base}/api/auth`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: 'pw' }),
  });
  expect(login.status).toBe(200);
  const cookie = login.headers.get('set-cookie')!.split(';')[0];

  const res = await fetch(`${base}/api/trades?from=2026-01-01`, { headers: { cookie } });
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ trades: [{ id: 't1', asset: 'BTC' }] });
  expect(seen).toHaveLength(1);
  expect(seen[0]).toMatch(/^\/trades\?/);
  expect(seen[0]).toContain('trade_date=gte.2026-01-01');
});

test('responses carry the vercel.json headers, and an unsupported source refuses to start', async () => {
  const base = await listen(await startServer({ apiDir, distDir, vercelConfig, port: 0 }));
  const res = await fetch(`${base}/`);
  expect(res.status).toBe(200);
  expect(await res.text()).toContain('<title>journal</title>');
  const expected = vercelConfig.headers.flatMap((rule) => rule.headers);
  expect(expected.length).toBeGreaterThan(0);
  for (const { key, value } of expected) expect(res.headers.get(key)).toBe(value);

  const unsupported = { headers: [{ source: '/api/(.*)', headers: [{ key: 'X-Test', value: '1' }] }] };
  await expect(startServer({ apiDir, distDir, vercelConfig: unsupported, port: 0 })).rejects.toThrow('/api/(.*)');
});
