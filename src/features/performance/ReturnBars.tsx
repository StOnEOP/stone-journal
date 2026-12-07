import { fmtPct } from '@/lib/format';
import { BENCH_COLORS, BENCHMARK_LABELS, type BenchmarkKey } from '@/features/performance/useBenchmarks';
import { pnlColor } from '@/lib/format';
import { SubHeading } from '@/ui/primitives';

interface Props {
  monthly: Map<string, number>;
  yearly: Map<string, number>;
  bench: Partial<Record<BenchmarkKey, { monthly: Map<string, number>; yearly: Map<string, number> }>>;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const BENCH_ORDER: BenchmarkKey[] = ['btc', 'spx'];
// You are the accent; bar position above or below zero shows the sign.
const YOU = '#ff7a00';
const MAX_MONTHS = 12;

/**
 * Grouped bars: you vs BTC vs SPX. By year once there are 2+ calendar years,
 * otherwise by month (last 12).
 */
export function ReturnBars({ monthly, yearly, bench }: Props) {
  const byYear = yearly.size >= 2;
  const keys = byYear ? [...yearly.keys()].sort() : [...monthly.keys()].sort().slice(-MAX_MONTHS);
  const benches = BENCH_ORDER.filter((k) => bench[k]);

  const groups = keys.map((key) => ({
    key,
    label: byYear ? key : MONTHS[Number(key.slice(5, 7)) - 1],
    you: (byYear ? yearly : monthly).get(key) ?? 0,
    bench: benches.map((k) => ({ k, v: (byYear ? bench[k]!.yearly : bench[k]!.monthly).get(key) ?? null })),
  }));

  const values = groups.flatMap((g) => [g.you, ...g.bench.map((b) => b.v ?? 0)]);
  // One linear scale for gains and losses; the zero line sits where that scale puts it.
  const maxPos = Math.max(0, ...values);
  const maxNeg = Math.max(0, ...values.map((v) => -v));
  const span = Math.max(0.01, maxPos + maxNeg);
  const posShare = maxPos / span; // share of plot height above zero

  return (
    <div className="flex flex-col">
      <SubHeading
        aside={
          <span className="flex items-center gap-4 text-fg-2">
            <Swatch color={YOU} label="You" />
            {benches.map((k) => <Swatch key={k} color={BENCH_COLORS[k]} label={BENCHMARK_LABELS[k]} />)}
          </span>
        }
      >Performance by {byYear ? 'year' : 'month'}</SubHeading>

      <div className="flex-1 min-h-[200px] flex items-stretch gap-2 border-b border-rule pb-1" role="img" aria-label={`Returns by ${byYear ? 'year' : 'month'} versus benchmarks`}>
        {groups.map((g) => (
          <div key={g.key} className="flex-1 min-w-0 flex flex-col">
            <div className="flex-1 relative flex gap-px">
              <Bar value={g.you} span={span} posShare={posShare} color={YOU} title={`You ${g.label}: ${fmtPct(g.you, { signed: true, decimals: 1 })}`} />
              {g.bench.map(({ k, v }) => (
                <Bar key={k} value={v ?? 0} span={span} posShare={posShare} color={BENCH_COLORS[k]} title={`${BENCHMARK_LABELS[k]} ${g.label}: ${v != null ? fmtPct(v, { signed: true, decimals: 1 }) : 'n/a'}`} />
              ))}
              <div className="absolute inset-x-0 border-t border-rule-2" style={{ top: `${posShare * 100}%` }} />
            </div>
            <p className="text-fg-3 text-center mt-1.5 truncate">{g.label}</p>
            <p className={`text-[12px] text-center ${pnlColor(g.you)}`}>
              {(g.you * 100 > 0 ? '+' : '') + (g.you * 100).toFixed(1)}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

function Bar({ value, span, posShare, color, title }: {
  value: number; span: number; posShare: number; color: string; title: string;
}) {
  const h = (Math.abs(value) / span) * 100;
  const style: React.CSSProperties = value >= 0
    ? { bottom: `${(1 - posShare) * 100}%`, height: `${h}%` }
    : { top: `${posShare * 100}%`, height: `${h}%` };
  return (
    <div className="flex-1 relative" title={title}>
      <div className="absolute inset-x-0" style={{ ...style, background: color }} />
    </div>
  );
}

function Swatch({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden className="w-3.5 h-0.5" style={{ background: color }} />
      {label}
    </span>
  );
}
