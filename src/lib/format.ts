// Single source of truth for formatting personal money and returns.
// Components never build "$" strings themselves; they call these (or <Money>)
// so share mode can swap every amount at once.

export const MASK = '•••';

/** Share mode on entry forms: blur typed amounts until the field is focused. */
export const SHARE_BLUR = '[&_input]:blur-[5px] [&_input:focus]:blur-none';

export function fmtUsd(v: number, opts: { signed?: boolean; decimals?: number } = {}): string {
  const { signed = false, decimals = 2 } = opts;
  const sign = v < 0 ? '-' : signed && v > 0 ? '+' : '';
  return `${sign}$${Math.abs(v).toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;
}

/** Amount in any ISO currency, e.g. fmtCurrency(1234.5, 'EUR') → "€1,234.50". */
export function fmtCurrency(v: number, code: string): string {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: code }).format(v);
  } catch {
    return `${code} ${v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
}

/** Fraction → percent string. 0.123 → "12.30%" (signed adds "+"). */
export function fmtPct(frac: number, opts: { signed?: boolean; decimals?: number } = {}): string {
  const { signed = false, decimals = 2 } = opts;
  const v = frac * 100;
  const sign = v < 0 ? '-' : signed && v > 0 ? '+' : '';
  return `${sign}${Math.abs(v).toFixed(decimals)}%`;
}

export function fmtR(r: number): string {
  return `${r > 0 ? '+' : r < 0 ? '-' : ''}${Math.abs(r).toFixed(2)}R`;
}

export function fmtRatio(v: number | null, decimals = 2): string {
  if (v == null) return '—';
  if (!Number.isFinite(v)) return '∞';
  return v.toFixed(decimals);
}

/** Green / red / gray for realized P&L and returns only. Cash flow is always neutral. */
export function pnlColor(v: number): string {
  return v > 0 ? 'text-up' : v < 0 ? 'text-down' : 'text-fg-3';
}
