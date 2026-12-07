import { useEffect, useState } from 'react';

/**
 * Daily USD → home-currency rate via Frankfurter (free, no key, European
 * Central Bank rates). Cached per currency in localStorage for 24h.
 */

interface FxRate {
  rate: number;       // units of the home currency per 1 USD
  date: string;       // YYYY-MM-DD from upstream (last ECB business day)
  fetchedAt: number;  // local timestamp ms
}

const CACHE_PREFIX = 'pq-fx-usd-';
const REFRESH_MS = 24 * 60 * 60 * 1000;

function loadCache(currency: string): FxRate | null {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + currency);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.rate !== 'number' || !Number.isFinite(parsed.rate)) return null;
    if (typeof parsed?.date !== 'string') return null;
    if (typeof parsed?.fetchedAt !== 'number') return null;
    return parsed as FxRate;
  } catch { return null; }
}

function saveCache(currency: string, rate: FxRate) {
  try { localStorage.setItem(CACHE_PREFIX + currency, JSON.stringify(rate)); } catch { /* quota */ }
}

const isFresh = (r: FxRate | null) => r != null && Date.now() - r.fetchedAt < REFRESH_MS;

export interface FxResult {
  /** The home currency this rate is for, or null when the journal is USD only. */
  currency: string | null;
  rate: number | null;   // null until the first successful fetch
  date: string | null;   // ECB rate date
  loading: boolean;
  error: string | null;
}

export function useFxRate(currency: string | null): FxResult {
  const [fetched, setFetched] = useState<{ currency: string; rate: FxRate } | null>(null);
  const [failed, setFailed] = useState<{ currency: string; message: string } | null>(null);

  const cached = currency ? loadCache(currency) : null;

  useEffect(() => {
    if (!currency || isFresh(loadCache(currency))) return;
    let cancelled = false;
    fetch(`https://api.frankfurter.dev/v1/latest?from=USD&to=${encodeURIComponent(currency)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`fx ${r.status}`))))
      .then((body) => {
        if (cancelled) return;
        const rate = body?.rates?.[currency];
        const date = body?.date;
        if (typeof rate !== 'number' || !Number.isFinite(rate)) throw new Error('bad fx response');
        if (typeof date !== 'string') throw new Error('bad fx date');
        const fresh: FxRate = { rate, date, fetchedAt: Date.now() };
        saveCache(currency, fresh);
        setFetched({ currency, rate: fresh });
      })
      .catch((err) => {
        if (cancelled) return;
        console.warn(`[fx] usd/${currency} fetch failed:`, err);
        setFailed({ currency, message: err instanceof Error ? err.message : 'fx fetch failed' });
      });
    return () => { cancelled = true; };
  }, [currency]);

  if (!currency) return { currency: null, rate: null, date: null, loading: false, error: null };
  const current = fetched?.currency === currency ? fetched.rate : cached;
  const error = failed?.currency === currency ? failed.message : null;
  return {
    currency,
    rate: current?.rate ?? null,
    date: current?.date ?? null,
    loading: !isFresh(current) && error == null,
    error,
  };
}
