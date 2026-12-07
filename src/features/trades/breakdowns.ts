import { DEMONS, EMOTION_LABELS, type Trade } from '@/types/journal';
import { rMultiple } from '@/features/performance/metrics';
import { NONE, WEEKDAY_LABELS, weekdayOf, type FilterKey, type TradeFilter } from '@/features/trades/filters';

const DEMON_LABELS = Object.fromEntries(DEMONS.map((d) => [d.key, d.label])) as Record<string, string>;

// Group trades by one attribute and score each group, so it is obvious where
// the edge comes from (and where it leaks).

export type Dimension = 'setup' | 'asset' | 'type' | 'direction' | 'weekday' | 'rules' | 'emotion' | 'demon' | 'account';

export const DIMENSIONS: Array<{ value: Dimension; label: string }> = [
  { value: 'setup', label: 'Setup' },
  { value: 'asset', label: 'Asset' },
  { value: 'type', label: 'Scalp / swing' },
  { value: 'direction', label: 'Long / short' },
  { value: 'rules', label: 'Rules' },
  { value: 'emotion', label: 'Emotion' },
  { value: 'demon', label: 'Demons' },
  { value: 'weekday', label: 'Weekday' },
  { value: 'account', label: 'Account' },
];

/** The filter key a dimension sets when one of its rows is clicked. */
export const DIMENSION_FILTER: Record<Dimension, FilterKey> = {
  asset: 'asset', type: 'type', direction: 'direction', weekday: 'weekday', rules: 'rules', account: 'account',
  setup: 'setup', emotion: 'emotion', demon: 'demon',
};

export interface BreakdownRow {
  key: string;
  label: string;
  /** Value to put in TradeFilter[DIMENSION_FILTER[dim]] for this row. */
  filterValue: TradeFilter[FilterKey];
  trades: number;
  wins: number;
  losses: number;
  be: number;
  /** wins / (wins + losses), null with no decided trades. Same rule as the KPI cards. */
  winRate: number | null;
  pnl: number;
  /** Sum and mean of R over trades that recorded risk. */
  totalR: number;
  rTrades: number;
  avgR: number | null;
  /** Gross win / gross loss in dollars; Infinity with no losses, null with no P&L. */
  profitFactor: number | null;
}

type Group = { key: string; label: string; filterValue: TradeFilter[FilterKey]; order: number };

/** Unlabelled trades sort last. */
const none = (label: string): Group => ({ key: NONE, label, filterValue: NONE, order: 99 });

/** A trade can sit in several groups (one per demon it has). */
function groupsOf(t: Trade, dim: Dimension, accountLabel: (id: string) => string): Group[] {
  switch (dim) {
    case 'setup': {
      const s = t.setup?.trim();
      return [s ? { key: s, label: s, filterValue: s, order: 0 } : none('No setup tagged')];
    }
    case 'emotion':
      return [t.emotion ? { key: t.emotion, label: EMOTION_LABELS[t.emotion] ?? t.emotion, filterValue: t.emotion, order: 0 } : none('Not recorded')];
    case 'demon':
      return t.demons?.length
        ? t.demons.map((d) => ({ key: d, label: DEMON_LABELS[d] ?? d, filterValue: d, order: 0 }))
        : [none('No demons')];
    default:
      return [groupOf(t, dim, accountLabel)];
  }
}

function groupOf(t: Trade, dim: Exclude<Dimension, 'setup' | 'emotion' | 'demon'>, accountLabel: (id: string) => string): Group {
  switch (dim) {
    case 'asset': return { key: t.asset, label: t.asset, filterValue: t.asset, order: 0 };
    case 'type': return { key: t.trade_type, label: t.trade_type === 'scalp' ? 'Scalp' : 'Swing', filterValue: t.trade_type, order: 0 };
    case 'direction': return { key: t.direction, label: t.direction === 'long' ? 'Long' : 'Short', filterValue: t.direction, order: 0 };
    case 'rules': return t.followed_rules
      ? { key: 'followed', label: 'Rules followed', filterValue: 'followed', order: 0 }
      : { key: 'broken', label: 'Rules broken', filterValue: 'broken', order: 1 };
    case 'account': return { key: t.account, label: accountLabel(t.account), filterValue: t.account, order: 0 };
    case 'weekday': {
      const w = weekdayOf(t.trade_date);
      return { key: String(w), label: WEEKDAY_LABELS[w], filterValue: w, order: w };
    }
  }
}

/** accountLabel turns an account id into its display name (Settings > Accounts). */
export function breakdown(trades: readonly Trade[], dim: Dimension, accountLabel: (id: string) => string = (id) => id): BreakdownRow[] {
  const groups = new Map<string, BreakdownRow & { order: number; grossWin: number; grossLoss: number }>();
  for (const t of trades) for (const g of groupsOf(t, dim, accountLabel)) {
    let row = groups.get(g.key);
    if (!row) {
      row = {
        key: g.key, label: g.label, filterValue: g.filterValue, order: g.order,
        trades: 0, wins: 0, losses: 0, be: 0, winRate: null, pnl: 0,
        totalR: 0, rTrades: 0, avgR: null, profitFactor: null, grossWin: 0, grossLoss: 0,
      };
      groups.set(g.key, row);
    }
    row.trades += 1;
    if (t.result === 'win') row.wins += 1;
    else if (t.result === 'loss') row.losses += 1;
    else row.be += 1;
    row.pnl += t.pnl_usd;
    if (t.pnl_usd > 0) row.grossWin += t.pnl_usd;
    else if (t.pnl_usd < 0) row.grossLoss -= t.pnl_usd;
    const r = rMultiple(t);
    if (r != null) { row.totalR += r; row.rTrades += 1; }
  }

  const rows = [...groups.values()].map(({ order, grossWin, grossLoss, ...row }) => {
    const decided = row.wins + row.losses;
    return {
      ...row,
      _order: order,
      winRate: decided > 0 ? row.wins / decided : null,
      avgR: row.rTrades > 0 ? row.totalR / row.rTrades : null,
      profitFactor: grossLoss > 0 ? grossWin / grossLoss : grossWin > 0 ? Infinity : null,
    };
  });

  // Weekday and rules keep their natural order; everything else by trade count.
  const natural = dim === 'weekday' || dim === 'rules';
  rows.sort((a, b) => natural ? a._order - b._order
    : a._order - b._order || b.trades - a.trades || a.label.localeCompare(b.label));
  return rows.map(({ _order, ...row }) => { void _order; return row; });
}
