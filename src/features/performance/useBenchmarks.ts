import { useEffect, useState } from 'react';
import type { CloseMap } from '@/features/performance/metrics';

// Daily closes for the journal's benchmarks: BTC (Hyperliquid) and SPX (OANDA).
// Keyed by the date the candle closes on: Hyperliquid daily candles open at
// 00:00 UTC, OANDA's at 17:00 New York, so open time + 12h lands on the right
// calendar day for both.

export type BenchmarkKey = 'btc' | 'spx';

export const BENCHMARK_LABELS: Record<BenchmarkKey, string> = { btc: 'BTC', spx: 'SPX' };
// Benchmarks stay grey so the one accent colour always means "you".
export const BENCH_COLORS: Record<BenchmarkKey, string> = { btc: '#9a9a9a', spx: '#555555' };

interface Candle { time: number; close: number }

const CACHE_PREFIX = 'pq-journal-bench-v1-';
const CACHE_MS = 6 * 60 * 60 * 1000;

function toCloseMap(candles: Candle[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const c of candles) {
    if (!Number.isFinite(c.close)) continue;
    m.set(new Date(c.time + 12 * 60 * 60 * 1000).toISOString().slice(0, 10), c.close);
  }
  return m;
}

function loadCache(key: BenchmarkKey, minCount: number): Map<string, number> | null {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { at: number; count: number; entries: [string, number][] };
    if (Date.now() - parsed.at > CACHE_MS || parsed.count < minCount) return null;
    return new Map(parsed.entries);
  } catch { return null; }
}

function saveCache(key: BenchmarkKey, count: number, m: Map<string, number>) {
  try {
    localStorage.setItem(CACHE_PREFIX + key, JSON.stringify({ at: Date.now(), count, entries: [...m.entries()] }));
  } catch { /* quota / blocked */ }
}

async function fetchCloses(key: BenchmarkKey, count: number): Promise<Map<string, number>> {
  const url = key === 'btc'
    ? `/api/hyperliquid-candles?symbol=BTC&interval=1d&count=${count}`
    : `/api/oanda-candles?symbol=SPX500USD&granularity=D&count=${count}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${key} ${res.status}`);
  const body = await res.json();
  return toCloseMap((body.candles ?? []) as Candle[]);
}

export interface BenchmarksResult {
  closes: Partial<Record<BenchmarkKey, CloseMap>>;
  errors: Partial<Record<BenchmarkKey, string>>;
  loading: boolean;
}

/** `sinceDate` is the first journal date; history is fetched from a few days before it. */
export function useBenchmarks(sinceDate: string | null): BenchmarksResult {
  const [closes, setCloses] = useState<BenchmarksResult['closes']>({});
  const [errors, setErrors] = useState<BenchmarksResult['errors']>({});
  const [loadedFor, setLoadedFor] = useState<string | null>(null);

  useEffect(() => {
    if (!sinceDate) return;
    const days = Math.ceil((Date.now() - new Date(`${sinceDate}T00:00:00Z`).getTime()) / 86_400_000);
    const count = Math.min(5000, Math.max(30, days + 10));
    let cancelled = false;

    Promise.all((['btc', 'spx'] as const).map(async (key) => {
      const cached = loadCache(key, count);
      if (cached) return { key, map: cached as Map<string, number> };
      try {
        const map = await fetchCloses(key, count);
        saveCache(key, count, map);
        return { key, map };
      } catch (e) {
        return { key, error: e instanceof Error ? e.message : 'failed' };
      }
    })).then((results) => {
      if (cancelled) return;
      const nextCloses: BenchmarksResult['closes'] = {};
      const nextErrors: BenchmarksResult['errors'] = {};
      for (const r of results) {
        if ('map' in r && r.map) nextCloses[r.key] = r.map;
        else if ('error' in r && r.error) nextErrors[r.key] = r.error;
      }
      setCloses(nextCloses);
      setErrors(nextErrors);
      setLoadedFor(sinceDate);
    });

    return () => { cancelled = true; };
  }, [sinceDate]);

  return { closes, errors, loading: sinceDate != null && loadedFor !== sinceDate };
}
