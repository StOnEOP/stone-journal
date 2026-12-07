import { useMemo, useState } from 'react';
import type { DayBucket } from '@/features/journal/useTradeJournal';
import { useShareMode } from '@/features/share-mode/context';
import { fmtPct } from '@/lib/format';
import { Money } from '@/ui/Money';
import { SubHeading, TextButton } from '@/ui/primitives';
import { cx } from '@/ui/classes';

interface Props {
  dailyPnL: ReadonlyMap<string, DayBucket>;
  /** Time-weighted return per day (all accounts), used in share mode. */
  dayReturns: ReadonlyMap<string, number>;
  selectedDay?: string | null;
  onSelectDay?: (date: string) => void;
  /** Days whose loss hit the daily max loss; marked with a dot. */
  maxDailyLoss?: number | null;
}

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTH_LABELS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function isoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function TradeCalendar({ dailyPnL, dayReturns, selectedDay, onSelectDay, maxDailyLoss = null }: Props) {
  const { shareMode } = useShareMode();
  const [cursor, setCursor] = useState<{ year: number; month: number }>(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  const { weeks, monthPnL, monthTrades, monthReturn } = useMemo(() => {
    const first = new Date(cursor.year, cursor.month, 1);
    const lastDay = new Date(cursor.year, cursor.month + 1, 0).getDate();

    // Monday-start grid: how many blanks before day 1
    const dow = first.getDay(); // 0=Sun..6=Sat
    const leadingBlanks = (dow + 6) % 7;

    const cells: Array<{ date: string | null; day?: number; bucket?: DayBucket }> = [];
    for (let i = 0; i < leadingBlanks; i++) cells.push({ date: null });
    for (let d = 1; d <= lastDay; d++) {
      const date = isoDate(new Date(cursor.year, cursor.month, d));
      cells.push({ date, day: d, bucket: dailyPnL.get(date) });
    }
    while (cells.length % 7 !== 0) cells.push({ date: null });

    const weeks: Array<typeof cells> = [];
    for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

    let mPnL = 0, mTrades = 0, mGrowth = 1;
    for (const cell of cells) {
      if (cell.bucket) { mPnL += cell.bucket.pnl; mTrades += cell.bucket.trades; }
      if (cell.date) mGrowth *= 1 + (dayReturns.get(cell.date) ?? 0);
    }

    return { weeks, monthPnL: mPnL, monthTrades: mTrades, monthReturn: mGrowth - 1 };
  }, [cursor, dailyPnL, dayReturns]);

  const todayIso = isoDate(new Date());

  function step(delta: number) {
    setCursor((c) => {
      const m = c.month + delta;
      const year = c.year + Math.floor(m / 12);
      const month = ((m % 12) + 12) % 12;
      return { year, month };
    });
  }

  return (
    <div>
      <SubHeading
        aside={
          <span className="flex items-center gap-4">
            <TextButton onClick={() => step(-1)} aria-label="Previous month">←</TextButton>
            <TextButton onClick={() => { const now = new Date(); setCursor({ year: now.getFullYear(), month: now.getMonth() }); }}>Today</TextButton>
            <TextButton onClick={() => step(1)} aria-label="Next month">→</TextButton>
          </span>
        }
      >{MONTH_LABELS[cursor.month]} {cursor.year}</SubHeading>
      <p className="-mt-1.5 mb-3 text-fg-3">
        {monthTrades} trade{monthTrades === 1 ? '' : 's'}, <span className={monthPnL > 0 ? 'text-up' : monthPnL < 0 ? 'text-down' : ''}>
          <Money usd={monthPnL} signed pct={monthReturn} />
        </span>
        {!shareMode && monthTrades > 0 && <>, {fmtPct(monthReturn, { signed: true })}</>}
      </p>

      <div className="grid grid-cols-7 border-b border-rule-2">
        {WEEKDAY_LABELS.map((d) => <div key={d} className="py-1.5 text-fg-3">{d}</div>)}
      </div>

      <div className="grid grid-cols-7">
        {weeks.flat().map((cell, i) => {
          if (!cell.date) return <div key={i} className="min-h-[60px] border-b border-rule" />;
          const pnl = cell.bucket?.pnl ?? 0;
          const hasTrades = !!cell.bucket;
          const isToday = cell.date === todayIso;
          const isSelected = cell.date === selectedDay;
          const dayRet = dayReturns.get(cell.date) ?? 0;
          const hitLimit = maxDailyLoss != null && hasTrades && pnl <= -maxDailyLoss;
          // Neutral heat: lighter grey for bigger days (saturates at ±3%). Direction is the number's colour.
          const intensity = hasTrades ? Math.min(1, Math.abs(dayRet) / 0.03) : 0;
          const bg = isSelected ? undefined : hasTrades ? `rgba(255, 255, 255, ${(0.03 + intensity * 0.09).toFixed(3)})` : undefined;

          return (
            <button
              key={i}
              type="button"
              onClick={() => onSelectDay?.(cell.date!)}
              disabled={!hasTrades}
              aria-pressed={isSelected}
              aria-label={hasTrades ? `Show trades on ${cell.date}${hitLimit ? ' (daily max loss hit)' : ''}` : cell.date!}
              title={hitLimit ? 'Daily max loss hit' : undefined}
              className={cx(
                'relative min-h-[60px] p-1.5 text-left border-b border-rule disabled:cursor-default',
                isSelected ? 'bg-fg text-black' : hasTrades && 'hover:outline hover:outline-1 hover:-outline-offset-1 hover:outline-fg-3',
              )}
              style={bg ? { background: bg } : undefined}
            >
              <div className="flex flex-col h-full justify-between gap-1">
                <span className="flex items-center justify-between">
                  <span className={cx(isSelected ? 'text-black' : isToday ? 'text-accent font-bold' : 'text-fg-3')}>{cell.day}</span>
                  {hitLimit && <span aria-hidden className={cx('size-1.5', isSelected ? 'bg-black' : 'bg-down')} />}
                </span>
                {hasTrades && (
                  <span className="text-right leading-tight">
                    <span className={cx('block text-[12px]', isSelected ? 'text-black' : pnl > 0 ? 'text-up' : pnl < 0 ? 'text-down' : 'text-fg-2')}>
                      {shareMode
                        ? fmtPct(dayRet, { signed: true, decimals: 1 })
                        : <Money usd={pnl} signed decimals={0} />}
                    </span>
                    <span className={cx('block text-[11px]', isSelected ? 'text-black/70' : 'text-fg-3')}>
                      {cell.bucket!.trades} trade{cell.bucket!.trades === 1 ? '' : 's'}
                    </span>
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
