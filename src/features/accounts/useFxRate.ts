import { useEffect, useState } from 'react';

/**
 * Daily USD→CAD rate via frankfurter.app (free, no key, ECB-sourced).
 * Cached in localStorage for 24h to avoid hammering on every mount.
 */

interface FxRate {
  rate: number;       // CAD per 1 USD
  date: string;       // YYYY-MM-DD from upstream (last ECB business day)
  fetchedAt: number;  // local timestamp ms
}

const CACHE_KEY = 'pq-fx-usdcad-v1';
const REFRESH_MS = 24 * 60 * 60 * 1000;

function loadCache(): FxRate | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.rate !== 'number' || !Number.isFinite(parsed.rate)) return null;
    if (typeof parsed?.date !== 'string') return null;
    if (typeof parsed?.fetchedAt !== 'number') return null;
    return parsed as FxRate;
  } catch { return null; }
}

function saveCache(rate: FxRate) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(rate)); } catch { /* quota */ }
}

export interface UsdCadResult {
  rate: number | null;   // null until first successful fetch
  date: string | null;   // ECB rate date
  loading: boolean;
  error: string | null;
}

export function useUsdCad(): UsdCadResult {
  const [state, setState] = useState<FxRate | null>(() => loadCache());
  // Loading from the start when there is no fresh cached rate.
  const [loading, setLoading] = useState(() => { const c = loadCache(); return !c || Date.now() - c.fetchedAt >= REFRESH_MS; });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const cached = loadCache();
    const now = Date.now();
    if (cached && now - cached.fetchedAt < REFRESH_MS) return; // still fresh

    let cancelled = false;
    fetch('https://api.frankfurter.dev/v1/latest?from=USD&to=CAD')
      .then((r) => r.ok ? r.json() : Promise.reject(new Error(`fx ${r.status}`)))
      .then((body) => {
        if (cancelled) return;
        const rate = body?.rates?.CAD;
        const date = body?.date;
        if (typeof rate !== 'number' || !Number.isFinite(rate)) throw new Error('bad fx response');
        if (typeof date !== 'string') throw new Error('bad fx date');
        const fresh: FxRate = { rate, date, fetchedAt: Date.now() };
        saveCache(fresh);
        setState(fresh);
      })
      .catch((err) => {
        if (!cancelled) {
          console.warn('[fx] usd/cad fetch failed:', err);
          setError(err instanceof Error ? err.message : 'fx fetch failed');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, []);

  return {
    rate: state?.rate ?? null,
    date: state?.date ?? null,
    loading,
    error,
  };
}
