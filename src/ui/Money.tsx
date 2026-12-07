import { useShareMode } from '@/features/share-mode/context';
import { MASK, fmtCurrency, fmtPct, fmtR, fmtUsd } from '@/lib/format';

interface Props {
  usd?: number;
  /** An amount in another currency instead of USD. */
  other?: { amount: number; currency: string };
  signed?: boolean;
  decimals?: number;
  /** Shown in share mode instead of the dollar value (fraction, e.g. 0.12 = 12%). */
  pct?: number | null;
  /** Shown in share mode instead of the dollar value, as an R-multiple. Takes priority over pct. */
  r?: number | null;
}

/**
 * A personal money amount. In share mode it becomes the R-multiple or % when
 * one is given, otherwise MASK. Never render a dollar amount any other way.
 */
export function Money({ usd, other, signed = false, decimals, pct, r }: Props) {
  const { shareMode } = useShareMode();
  if (shareMode) {
    if (r != null && Number.isFinite(r)) return <>{fmtR(r)}</>;
    if (pct != null && Number.isFinite(pct)) return <>{fmtPct(pct, { signed })}</>;
    return <span aria-label="hidden amount">{MASK}</span>;
  }
  if (other) return <>{fmtCurrency(other.amount, other.currency)}</>;
  return <>{fmtUsd(usd ?? 0, { signed, decimals })}</>;
}
