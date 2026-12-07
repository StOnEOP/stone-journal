import { useMemo, useState } from 'react';
import type { JournalStats } from '@/features/journal/useTradeJournal';
import type { JournalConfig, Payout, Trade } from '@/types/journal';
import { buildDailyReturns, compound, rMultiple } from '@/features/performance/metrics';
import { fmtPct, fmtR, fmtRatio } from '@/lib/format';
import { Money } from '@/ui/Money';
import { Stat, StatRow } from '@/ui/primitives';
import { toneOf } from '@/ui/classes';

interface Props {
  stats: JournalStats;
  trades: readonly Trade[];
  payouts: readonly Payout[];
  config: JournalConfig;
}

function iso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function TradingStats({ stats, trades, payouts, config }: Props) {
  const [hideWinLoss, setHideWinLoss] = useState(() => {
    try { return localStorage.getItem('journal.hideWinLoss') === '1'; } catch { return false; }
  });
  const toggleWinLoss = () => {
    setHideWinLoss((h) => {
      try { localStorage.setItem('journal.hideWinLoss', h ? '0' : '1'); } catch { /* ignore */ }
      return !h;
    });
  };

  // Expectancy in R over trades that recorded a risk.
  const expectancy = useMemo(() => {
    const rs = trades.map(rMultiple).filter((r): r is number => r != null);
    return { value: rs.length ? rs.reduce((s, r) => s + r, 0) / rs.length : null, n: rs.length };
  }, [trades]);

  // Period returns (time-weighted, all accounts) for share mode.
  const period = useMemo(() => {
    const now = new Date();
    const today = iso(now);
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    const monthStart = `${today.slice(0, 7)}-01`;
    const rows = buildDailyReturns(trades, payouts, config, [], today);
    const since = (from: string) => compound(rows.filter((r) => r.date >= from && r.date <= today).map((r) => r.ret));
    return { today: since(today), week: since(iso(weekStart)), month: since(monthStart) };
  }, [trades, payouts, config]);

  const noTrades = trades.length === 0;

  // "∞" reads like a glitch; say what it means.
  const weekPf = stats.weeklyTradeCount === 0 ? 'no trades'
    : !Number.isFinite(stats.weeklyProfitFactor) ? 'no losses' : fmtRatio(stats.weeklyProfitFactor);

  return (
    <StatRow cols={6}>
      <Stat
        label="Win rate"
        value={noTrades ? '—' : fmtPct(stats.winRate, { decimals: 1 })}
        dim={noTrades}
        sub={hideWinLoss ? '\u00a0' : `${stats.wins}W ${stats.losses}L ${stats.be}BE`}
        action={
          <button
            type="button"
            onClick={toggleWinLoss}
            data-capture-hide
            title={hideWinLoss ? 'Show wins/losses' : 'Hide wins/losses'}
            className="text-[12px] text-fg-3 hover:text-fg opacity-0 group-hover:opacity-100 focus:opacity-100"
          >{hideWinLoss ? 'Show' : 'Hide'}</button>
        }
      />
      <Stat label="Profit factor" value={noTrades ? '—' : fmtRatio(stats.profitFactor)} dim={noTrades} sub={`This week: ${weekPf}`} />
      <Stat
        label="Expectancy"
        value={expectancy.value != null ? fmtR(expectancy.value) : '—'}
        tone={expectancy.value != null ? toneOf(expectancy.value) : undefined}
        dim={expectancy.value == null}
        sub={`Avg per trade, ${expectancy.n} with risk`}
      />
      <Stat
        label="Today"
        value={<Money usd={stats.todayPnL} signed pct={period.today} />}
        tone={toneOf(stats.todayPnL)}
        sub={fmtPct(period.today, { signed: true })}
      />
      <Stat
        label="This week"
        value={<Money usd={stats.weekPnL} signed pct={period.week} />}
        tone={toneOf(stats.weekPnL)}
        sub={`${fmtPct(period.week, { signed: true })}, ${stats.weeklyTradeCount} trade${stats.weeklyTradeCount === 1 ? '' : 's'}`}
      />
      <Stat
        label="This month"
        value={<Money usd={stats.monthPnL} signed pct={period.month} />}
        tone={toneOf(stats.monthPnL)}
        sub={fmtPct(period.month, { signed: true })}
      />
    </StatRow>
  );
}
