import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BaselineSeries,
  createChart,
  LineSeries,
  LineStyle,
  PriceScaleMode,
  type IChartApi,
  type ISeriesApi,
  type MouseEventParams,
  type Time,
} from 'lightweight-charts';
import type { DailyRow, IndexPoint } from '@/features/performance/metrics';
import { fmtPct, pnlColor } from '@/lib/format';
import { Segmented, SubHeading } from '@/ui/primitives';
import { Money } from '@/ui/Money';
import { BENCH_COLORS, BENCHMARK_LABELS, type BenchmarkKey } from '@/features/performance/useBenchmarks';
import type { BenchView } from '@/features/performance/PerformanceSection';

interface Props {
  index: IndexPoint[];
  drawdown: IndexPoint[];
  rows: DailyRow[];
  benches: Partial<Record<BenchmarkKey, BenchView>>;
  logScale: boolean;
  onToggleLog: () => void;
  totalReturn: number;
  maxDrawdown: number;
}

const ACCENT = '#ff7a00';
const RED = '#f2555a';
const FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif';
const BENCH_ORDER: BenchmarkKey[] = ['btc', 'spx'];

type SeriesKey = 'strategy' | BenchmarkKey;

function fmtDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function GrowthChart({ index, drawdown, rows, benches, logScale, onToggleLog, totalReturn, maxDrawdown }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const growthRef = useRef<Partial<Record<SeriesKey, ISeriesApi<'Line'>>>>({});
  const ddRef = useRef<ISeriesApi<'Baseline'> | null>(null);
  const ddBenchRef = useRef<Partial<Record<BenchmarkKey, ISeriesApi<'Line'>>>>({});
  const [hoverDate, setHoverDate] = useState<string | null>(null);

  // Create once.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const chart = createChart(container, {
      width: container.clientWidth,
      height: container.clientHeight,
      layout: {
        background: { color: 'transparent' },
        textColor: '#737373',
        fontFamily: FONT,
        fontSize: 11,
        attributionLogo: false,
        panes: { separatorColor: '#3a3a3a', separatorHoverColor: '#3a3a3a', enableResize: false },
      },
      grid: { vertLines: { visible: false }, horzLines: { color: '#1f1f1f' } },
      rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.08, bottom: 0.05 } },
      timeScale: { borderVisible: false, fixLeftEdge: true, fixRightEdge: true },
      crosshair: {
        vertLine: { color: '#3a3a3a', style: LineStyle.Solid, labelBackgroundColor: '#1f1f1f' },
        horzLine: { color: '#3a3a3a', style: LineStyle.Dashed, labelBackgroundColor: '#1f1f1f' },
      },
      handleScroll: false,
      handleScale: false,
    });

    const ratioFormat = { type: 'custom' as const, formatter: (v: number) => `${v.toFixed(2)}×`, minMove: 0.0001 };
    const pctFormat = { type: 'custom' as const, formatter: (v: number) => `${v.toFixed(1)}%`, minMove: 0.01 };

    // Pane 0: growth of 1 unit. Benchmarks first so the strategy line draws on top.
    for (const k of BENCH_ORDER) {
      growthRef.current[k] = chart.addSeries(LineSeries, {
        color: BENCH_COLORS[k], lineWidth: 1, lineStyle: LineStyle.Solid,
        priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, priceFormat: ratioFormat,
      }, 0);
    }
    growthRef.current.strategy = chart.addSeries(LineSeries, {
      color: ACCENT, lineWidth: 2, priceLineVisible: false, lastValueVisible: true, priceFormat: ratioFormat,
    }, 0);

    // Pane 1: drawdown from peak.
    for (const k of BENCH_ORDER) {
      ddBenchRef.current[k] = chart.addSeries(LineSeries, {
        color: BENCH_COLORS[k], lineWidth: 1, lineStyle: LineStyle.Dotted,
        priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, priceFormat: pctFormat,
      }, 1);
    }
    ddRef.current = chart.addSeries(BaselineSeries, {
      baseValue: { type: 'price', price: 0 },
      topLineColor: RED, topFillColor1: 'transparent', topFillColor2: 'transparent',
      bottomLineColor: RED, bottomFillColor1: 'rgba(242, 85, 90, 0.04)', bottomFillColor2: 'rgba(242, 85, 90, 0.16)',
      lineWidth: 1, priceLineVisible: false, lastValueVisible: false, priceFormat: pctFormat,
    }, 1);

    const panes = chart.panes();
    panes[0]?.setStretchFactor(0.68);
    panes[1]?.setStretchFactor(0.32);

    const onMove = (param: MouseEventParams<Time>) => {
      setHoverDate(param.time && param.point ? (param.time as string) : null);
    };
    chart.subscribeCrosshairMove(onMove);

    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      chart.resize(width, height);
      chart.timeScale().fitContent();
    });
    ro.observe(container);

    chartRef.current = chart;
    return () => {
      ro.disconnect();
      chart.unsubscribeCrosshairMove(onMove);
      chart.remove();
      chartRef.current = null;
      growthRef.current = {};
      ddBenchRef.current = {};
      ddRef.current = null;
    };
  }, []);

  // Data.
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const toLine = (pts: IndexPoint[], mult = 1) => pts.map((p) => ({ time: p.date as Time, value: p.value * mult }));
    growthRef.current.strategy?.setData(toLine(index));
    ddRef.current?.setData(toLine(drawdown, 100));
    for (const k of BENCH_ORDER) {
      const b = benches[k];
      growthRef.current[k]?.setData(b ? toLine(b.index) : []);
      ddBenchRef.current[k]?.setData(b ? toLine(b.drawdown, 100) : []);
    }
    chart.timeScale().fitContent();
  }, [index, drawdown, benches]);

  // Log scale on the growth pane only.
  useEffect(() => {
    chartRef.current?.priceScale('right', 0).applyOptions({
      mode: logScale ? PriceScaleMode.Logarithmic : PriceScaleMode.Normal,
    });
  }, [logScale]);

  // Readout: hovered day, or the latest day.
  const lookup = useMemo(() => {
    const byDate = <T extends { date: string }>(xs: readonly T[] | undefined) => new Map((xs ?? []).map((x) => [x.date, x]));
    return {
      index: byDate(index),
      dd: byDate(drawdown),
      rows: byDate(rows),
      bench: Object.fromEntries(BENCH_ORDER.map((k) => [k, byDate(benches[k]?.index)])) as Record<BenchmarkKey, Map<string, IndexPoint>>,
    };
  }, [index, drawdown, rows, benches]);

  const at = hoverDate ?? index[index.length - 1]?.date;
  const ret = at ? (lookup.index.get(at)?.value ?? 1) - 1 : totalReturn;
  const row = at ? lookup.rows.get(at) : undefined;

  return (
    <div>
      <SubHeading
        aside={<Segmented label="Scale" options={[{ value: 'lin', label: 'Linear' }, { value: 'log', label: 'Log' }]} value={logScale ? 'log' : 'lin'} onChange={(v) => { if ((v === 'log') !== logScale) onToggleLog(); }} />}
      >Growth of 1 unit</SubHeading>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-fg-2">
        <span className="text-fg-3">{at ? fmtDate(at) : ''}</span>
        <LegendItem color={ACCENT} label="You" value={fmtPct(ret, { signed: true })} valueClass={pnlColor(ret)} />
        {BENCH_ORDER.map((k) => {
          const p = at ? lookup.bench[k].get(at) : undefined;
          if (!benches[k]) return null;
          const r = p ? p.value - 1 : 0;
          return <LegendItem key={k} color={BENCH_COLORS[k]} label={BENCHMARK_LABELS[k]} value={fmtPct(r, { signed: true })} valueClass={pnlColor(r)} />;
        })}
        {row && (
          <span>
            Equity <span className="text-fg"><Money usd={row.endEquity} pct={null} /></span>
            {row.pnl !== 0 && <>, day <span className={pnlColor(row.pnl)}><Money usd={row.pnl} signed pct={row.ret} /></span></>}
          </span>
        )}
      </div>

      <div ref={containerRef} className="mt-2 h-[360px] sm:h-[440px] w-full" />

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 mt-2 text-fg-2">
        <span className="text-fg-3">Drawdown from peak</span>
        <LegendItem color={RED} label="You" value={fmtPct(at ? lookup.dd.get(at)?.value ?? 0 : maxDrawdown)} />
        <span>Max <span className="text-down">{fmtPct(maxDrawdown)}</span></span>
        {BENCH_ORDER.map((k) => benches[k] && (
          <span key={k}>{BENCHMARK_LABELS[k]} max <span className="text-fg">{fmtPct(benches[k]!.maxDrawdown)}</span></span>
        ))}
      </div>
    </div>
  );
}

function LegendItem({ color, label, value, valueClass = 'text-fg' }: {
  color: string; label: string; value: string; valueClass?: string;
}) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden className="inline-block w-3.5 h-0.5" style={{ background: color }} />
      {label} <span className={valueClass}>{value}</span>
    </span>
  );
}
