import { useMemo, useState } from 'react';
import type { Account, JournalConfig, Payout, Trade } from '@/types/journal';
import { accountDef, accountName, allAccountIds } from '@/features/accounts/accounts';
import { InlineSelect, Section, Segmented, Stat, StatRow, SubHeading } from '@/ui/primitives';
import { toneOf } from '@/ui/classes';
import {
  addDays,
  alignBenchmark,
  buildDailyReturns,
  computeMetrics,
  correlation,
  drawdownSeries,
  flatHistory,
  growthIndex,
  MIN_DAYS_ANNUAL,
  MIN_DAYS_CORRELATION,
  MIN_DAYS_RELIABLE,
  monthlyReturns,
  yearlyReturns,
  type BenchmarkRow,
  type DailyRow,
  type IndexPoint,
} from '@/features/performance/metrics';
import { fmtPct, fmtRatio } from '@/lib/format';
import { Money } from '@/ui/Money';
import { BENCHMARK_LABELS, useBenchmarks, type BenchmarkKey } from '@/features/performance/useBenchmarks';
import { SPX_GUIDE_URL } from '@/lib/links';
import { GrowthChart } from '@/features/performance/GrowthChart';
import { MonthlyReturns } from '@/features/performance/MonthlyReturns';
import { ReturnBars } from '@/features/performance/ReturnBars';

interface Props {
  trades: readonly Trade[];
  payouts: readonly Payout[];
  config: JournalConfig;
  /** Rendered between the portfolio KPIs and the chart (the trading KPI row). */
  afterKpis?: React.ReactNode;
  /** Opens the Setup page (where the S&P 500 data key is entered). */
  onOpenSetup?: () => void;
}

type Range = '90D' | 'YTD' | '1Y' | 'ALL';
const RANGES: Range[] = ['90D', 'YTD', '1Y', 'ALL'];
const BENCHES: BenchmarkKey[] = ['btc', 'spx'];

function localToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function rangeStart(r: Range, today: string): string | null {
  switch (r) {
    case '90D': return addDays(today, -89);
    case 'YTD': return `${today.slice(0, 4)}-01-01`;
    case '1Y': return addDays(today, -364);
    default: return null;
  }
}

export interface BenchView {
  rows: BenchmarkRow[];
  index: IndexPoint[];
  drawdown: IndexPoint[];
  totalReturn: number;
  maxDrawdown: number;
}

function benchView(rows: BenchmarkRow[] | null): BenchView | null {
  if (!rows) return null;
  const index = growthIndex(rows);
  const drawdown = drawdownSeries(index);
  return {
    rows,
    index,
    drawdown,
    totalReturn: index[index.length - 1].value - 1,
    maxDrawdown: Math.min(0, ...drawdown.map((p) => p.value)),
  };
}

export function PerformanceSection({ trades, payouts, config, afterKpis, onOpenSetup }: Props) {
  const [account, setAccount] = useState<Account | 'all'>('all');
  const [range, setRange] = useState<Range>('ALL');
  const [logScale, setLogScale] = useState(false);
  const today = localToday();
  const accounts = account === 'all' ? [] : [account];
  const accountIds = allAccountIds(config, trades, payouts);

  // Full history for the selected account(s).
  const builtRows = useMemo(
    () => buildDailyReturns(trades, payouts, config, accounts, today),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [trades, payouts, config, account, today],
  );
  // Nothing logged yet: show the full section, flat, instead of hiding it.
  const empty = builtRows.length === 0;
  const allRows = useMemo(
    () => (empty ? flatHistory(today, config.accounts.reduce((s, a) => s + a.startingBalance, 0)) : builtRows),
    [empty, builtRows, today, config.accounts],
  );

  const firstDate = allRows[0]?.date ?? null;
  const bench = useBenchmarks(firstDate);

  // Window for KPIs + chart.
  const rows: DailyRow[] = useMemo(() => {
    const from = rangeStart(range, today);
    return from ? allRows.filter((r) => r.date >= from) : allRows;
  }, [allRows, range, today]);

  const metrics = useMemo(() => computeMetrics(rows), [rows]);
  const index = useMemo(() => growthIndex(rows), [rows]);
  const drawdown = useMemo(() => drawdownSeries(index), [index]);
  const dates = useMemo(() => rows.map((r) => r.date), [rows]);

  const benches = useMemo(() => {
    const out: Partial<Record<BenchmarkKey, BenchView>> = {};
    for (const k of BENCHES) {
      const closes = bench.closes[k];
      const v = closes ? benchView(alignBenchmark(closes, dates)) : null;
      if (v) out[k] = v;
    }
    return out;
  }, [bench.closes, dates]);

  const corr = useMemo(() => {
    const out: Partial<Record<BenchmarkKey, { value: number | null; n: number }>> = {};
    for (const k of BENCHES) {
      const b = benches[k];
      if (b) out[k] = correlation(rows, b.rows);
    }
    return out;
  }, [benches, rows]);

  // Calendar-based views always use the full history.
  const allMetrics = useMemo(() => computeMetrics(allRows), [allRows]);
  const monthly = useMemo(() => monthlyReturns(allRows), [allRows]);
  const yearly = useMemo(() => yearlyReturns(allRows), [allRows]);
  const allDates = useMemo(() => allRows.map((r) => r.date), [allRows]);
  const benchCalendar = useMemo(() => {
    const out: Partial<Record<BenchmarkKey, { monthly: Map<string, number>; yearly: Map<string, number> }>> = {};
    for (const k of BENCHES) {
      const closes = bench.closes[k];
      const aligned = closes ? alignBenchmark(closes, allDates) : null;
      if (aligned) out[k] = { monthly: monthlyReturns(aligned), yearly: yearlyReturns(aligned) };
    }
    return out;
  }, [bench.closes, allDates]);

  const pnl = rows.reduce((s, r) => s + r.pnl, 0);

  const sinceLabel = rows[0] ? new Date(`${rows[0].date}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '';

  return (
    <Section
      title="Performance"
      description={empty ? 'No trades yet. Everything here fills in as you log trades.' : `Portfolio since ${sinceLabel}, ${metrics.days} days`}
      actions={
        <>
          <InlineSelect
            label="Account"
            value={account}
            active={account !== 'all'}
            onChange={(e) => setAccount(e.target.value as Account | 'all')}
          >
            <option value="all">Account: all</option>
            {accountIds.map((a) => (
              <option key={a} value={a}>Account: {accountName(config, a)}{accountDef(config, a)?.archived ? ' (archived)' : ''}</option>
            ))}
          </InlineSelect>
          <Segmented label="Range" options={RANGES.map((r) => ({ value: r, label: r === 'ALL' ? 'All' : r }))} value={range} onChange={setRange} />
        </>
      }
    >
      <StatRow cols={5}>
        <Stat
          label="Total return"
          value={fmtPct(metrics.totalReturn, { signed: true })}
          tone={toneOf(metrics.totalReturn)}
          sub={<><Money usd={pnl} signed pct={null} /> realized</>}
        />
        <Stat
          label="CAGR"
          value={metrics.cagr != null ? fmtPct(metrics.cagr, { signed: true }) : '—'}
          tone={metrics.cagr != null ? toneOf(metrics.cagr) : undefined}
          dim={metrics.cagr == null}
          sub={metrics.cagr == null ? `Needs ${MIN_DAYS_ANNUAL} days (${metrics.days} so far)` : 'Annualized'}
        />
        <Stat label="Sharpe" value={fmtRatio(metrics.sharpe)} dim={!metrics.reliable} sub={sampleSub(metrics.days)} />
        <Stat label="Sortino" value={fmtRatio(metrics.sortino)} dim={!metrics.reliable} sub={sampleSub(metrics.days)} />
        <Stat
          label="Max drawdown"
          value={fmtPct(metrics.maxDrawdown)}
          tone={metrics.maxDrawdown < 0 ? 'down' : undefined}
          sub="From peak"
        />
        <Stat
          label="Calmar"
          value={fmtRatio(metrics.calmar)}
          dim={metrics.calmar == null}
          sub={metrics.calmar == null ? (metrics.cagr == null ? 'Needs CAGR' : 'No drawdown yet') : 'CAGR / max drawdown'}
        />
        <Stat
          label="Volatility"
          value={metrics.volatility != null ? fmtPct(metrics.volatility, { decimals: 1 }) : '—'}
          dim={!metrics.reliable}
          sub={metrics.reliable ? 'Annualized' : sampleSub(metrics.days)}
        />
        <Stat
          label="Positive months"
          value={!empty && metrics.positiveMonths != null ? fmtPct(metrics.positiveMonths, { decimals: 0 }) : '—'}
          dim={empty}
          sub={empty ? 'No trades yet' : `${metrics.months} month${metrics.months === 1 ? '' : 's'}`}
        />
        {BENCHES.map((k) => {
          const c = corr[k];
          return (
            <Stat
              key={k}
              label={`Corr. to ${BENCHMARK_LABELS[k]}`}
              value={c?.value != null ? c.value.toFixed(2) : '—'}
              dim={c?.value == null}
              sub={
                bench.errors[k] ? <BenchmarkUnavailable bench={k} reason={bench.errors[k]} onOpenSetup={onOpenSetup} />
                  : !c ? (bench.loading ? 'Loading…' : 'No data')
                    : empty ? 'No trades yet'
                      : c.value == null ? (c.n < MIN_DAYS_CORRELATION ? `Needs ${MIN_DAYS_CORRELATION} days (${c.n} so far)` : 'Not enough variation yet')
                        : `${c.n} days`
              }
            />
          );
        })}
      </StatRow>

      {afterKpis && (
        <div className="mt-8">
          <SubHeading aside="All accounts, all time">Trading</SubHeading>
          {afterKpis}
        </div>
      )}

      <div className="mt-8">
        <GrowthChart
          index={index}
          drawdown={drawdown}
          rows={rows}
          benches={benches}
          logScale={logScale}
          onToggleLog={() => setLogScale((v) => !v)}
          totalReturn={metrics.totalReturn}
          maxDrawdown={metrics.maxDrawdown}
        />
      </div>

      <div className="mt-8 grid grid-cols-1 xl:grid-cols-[3fr_2fr] gap-10 items-start">
        <MonthlyReturns
          monthly={monthly}
          yearly={yearly}
          bench={benchCalendar}
          best={allMetrics.bestMonth}
          worst={allMetrics.worstMonth}
          today={today}
        />
        <ReturnBars monthly={monthly} yearly={yearly} bench={benchCalendar} />
      </div>

      <p className="mt-6 text-[12px] text-fg-3 max-w-[900px]">
        Time-weighted daily returns on realized P&amp;L. Deposits and withdrawals never count as gains or losses.
        Every calendar day counts (non-trading days are 0%), annualized over 365 days, risk-free rate 0%.
        Ratios are greyed out under {MIN_DAYS_RELIABLE} days.
      </p>
    </Section>
  );
}

function sampleSub(days: number): string {
  return days >= MIN_DAYS_RELIABLE ? `${days} days` : `${days}/${MIN_DAYS_RELIABLE} days, low sample`;
}

/** Why a benchmark has no data, with a pointer to how to turn it on. */
function BenchmarkUnavailable({ bench, reason, onOpenSetup }: { bench: BenchmarkKey; reason?: string; onOpenSetup?: () => void }) {
  if (bench !== 'spx') return <>Data unavailable</>;
  const link = 'underline underline-offset-4 hover:text-fg';
  if (reason === 'not configured' && onOpenSetup) {
    return <button type="button" onClick={onOpenSetup} className={link} data-capture-hide>Add a free data key in Setup</button>;
  }
  return <a href={SPX_GUIDE_URL} target="_blank" rel="noreferrer" className={link}>Data unavailable</a>;
}
