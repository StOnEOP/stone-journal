import { useShareMode } from '@/features/share-mode/context';
import { MASK, fmtCad, fmtPct, fmtR, fmtUsd } from '@/lib/format';

interface Props {
  usd?: number;
  cad?: number;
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
export function Money({ usd, cad, signed = false, decimals, pct, r }: Props) {
  const { shareMode } = useShareMode();
  if (shareMode) {
    if (r != null && Number.isFinite(r)) return <>{fmtR(r)}</>;
    if (pct != null && Number.isFinite(pct)) return <>{fmtPct(pct, { signed })}</>;
    return <span aria-label="hidden amount">{MASK}</span>;
  }
  if (cad != null) return <>{fmtCad(cad)}</>;
  return <>{fmtUsd(usd ?? 0, { signed, decimals })}</>;
}
