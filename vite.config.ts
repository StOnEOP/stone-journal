import { fileURLToPath, URL } from 'node:url';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { parseCount, spxFromYahoo } from './api/_lib/spx';

/**
 * The local setup has no Vercel functions, so its dev and preview server
 * answers /api/spx-candles itself (Yahoo Finance, no key). Browsers can't
 * call Yahoo directly because it doesn't allow cross-origin requests.
 */
function localSpxApi(): Plugin {
  const handle = (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    if (!req.url?.startsWith('/api/spx-candles')) return next();
    const count = parseCount(new URL(req.url, 'http://localhost').searchParams.get('count') ?? undefined);
    res.setHeader('Content-Type', 'application/json');
    spxFromYahoo(count)
      .then((candles) => res.end(JSON.stringify({ candles, source: 'yahoo' })))
      .catch((e: unknown) => { res.statusCode = 502; res.end(JSON.stringify({ error: e instanceof Error ? e.message : String(e) })); });
  };
  return {
    name: 'pq-local-spx-api',
    configureServer: (server) => { server.middlewares.use(handle); },
    configurePreviewServer: (server) => { server.middlewares.use(handle); },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), ...(mode === 'browser' ? [localSpxApi()] : [])],
  // Only PQ_PUBLIC_* variables may reach the browser bundle, so a leftover
  // VITE_* secret in an env file can never be shipped by accident.
  envPrefix: 'PQ_PUBLIC_',
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
}));
