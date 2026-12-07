import { createElement as h, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ShareModeProvider } from '@/features/share-mode/ShareModeProvider';
import { AccountBalances } from '@/features/accounts/AccountBalances';
import { TradingStats } from '@/features/performance/TradingStats';
import { TradeLog } from '@/features/trades/TradeLog';
import { TradeCalendar } from '@/features/trades/TradeCalendar';
import { CashFlowDialog } from '@/features/accounts/CashFlowDialog';
import { PerformanceSection } from '@/features/performance/PerformanceSection';
import { PropFirms } from '@/features/prop/PropFirms';
import { Breakdown } from '@/features/trades/Breakdown';
import type { JournalStats, DayBucket } from '@/features/journal/useTradeJournal';
import type { JournalConfig, Payout, Trade } from '@/types/journal';

// Share mode must never render a personal dollar amount. Every fixture amount
// below uses distinctive digits so a leak of the raw number is also caught.

const today = (() => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
})();

const config: JournalConfig = {
  name: 'PQ Journal',
  accounts: [
    { id: 'nado', name: 'Nado', type: 'perps', startingBalance: 7314.29, archived: false },
    { id: 'hyperliquid', name: 'Hyperliquid', type: 'perps', startingBalance: 8457.61, archived: false },
  ],
  maxScalpsPerDay: 3,
  maxDailyLoss: 246.81,
  homeCurrency: 'EUR',
};

const trades: Trade[] = [
  {
    id: 't1', trade_date: today, account: 'hyperliquid', asset: 'BTC', trade_num: null, trade_type: 'scalp',
    direction: 'long', result: 'win', followed_rules: true, risk_usd: 213.47, pnl_usd: 641.93,
    notes: null, position_open: false, close_pct: null,
    setup: 'VWAP reclaim', emotion: 'calm', demons: ['exited_too_soon'], entry_price: 100, stop_price: 95, exit_price: 115,
    chart_url: 'https://example.com/c', fees_usd: 3.97,
  },
  {
    id: 't2', trade_date: today, account: 'nado', asset: 'ETH', trade_num: null, trade_type: 'swing',
    direction: 'short', result: 'loss', followed_rules: false, risk_usd: 0, pnl_usd: -187.59,
    notes: null, position_open: false, close_pct: null,
  },
];

const payouts: Payout[] = [{ id: 'p1', date: today, amount: -1516.83, source: '', account: 'hyperliquid' }];

const stats: JournalStats = {
  byAccount: {
    nado: { realizedPnL: -187.59, startingBalance: 7314.29, currentBalance: 7126.7, cashFlow: 0, returnPct: -0.0256, trades: 1 },
    hyperliquid: { realizedPnL: 641.93, startingBalance: 8457.61, currentBalance: 7582.71, cashFlow: -1516.83, returnPct: 0.0759, trades: 1 },
  },
  totalStartingBalance: 15771.9,
  totalCurrentBalance: 14709.41,
  totalRealizedPnL: 454.34,
  totalReturnPct: 0.0288,
  totalCashFlow: -1516.83,
  payoutsTotal: 0,
  wins: 1, losses: 1, be: 0,
  winRate: 0.5, profitFactor: 3.42,
  todayPnL: 454.34, weekPnL: 454.34, monthPnL: 454.34,
  weeklyTradeCount: 2, weeklyProfitFactor: 3.42,
};

const dailyPnL = new Map<string, DayBucket>([[today, { pnl: 454.34, trades: 2, byAccount: {} }]]);
const noop = () => {};

const views: Record<string, () => ReactElement> = {
  balances: () => h(AccountBalances, {
    stats, config, fx: { currency: 'EUR', rate: 0.9213, date: today, loading: false, error: null },
    onManageCashFlow: noop, onOpenSettings: noop,
  }),
  tradingKpis: () => h(TradingStats, { stats, trades, payouts, config }),
  tradeTable: () => h(TradeLog, {
    trades, config, capitalAt: () => 8457.61, filter: {}, onFilterChange: noop, onEdit: noop, onDelete: noop,
  }),
  calendar: () => h(TradeCalendar, { dailyPnL, dayReturns: new Map([[today, 0.0288]]), maxDailyLoss: 100 }),
  payouts: () => h(CashFlowDialog, { payouts, config, onAdd: noop, onRemove: noop, onClose: noop }),
  breakdowns: () => h(Breakdown, { trades, config, filter: {}, onFilterChange: noop }),
  performance: () => h(PerformanceSection, { trades, payouts, config }),
  propFirms: () => h(PropFirms, {
    prop: {
      state: {
        accounts: [
          { id: 'a', firm: 'Firm A', size: 10000, status: 'funded', openedOn: '2026-10-01', passedOn: '2026-10-09' },
          { id: 'b', firm: 'Firm B', size: 5000, status: 'evaluation', openedOn: '2026-11-01' },
        ],
        txns: [
          { id: '1', accountId: 'a', date: '2026-10-01', type: 'fee', amount: 137.29 },
          { id: '2', accountId: 'b', date: '2026-11-01', type: 'fee', amount: 61.73 },
          { id: '3', accountId: 'a', date: '2026-11-20', type: 'payout', amount: 913.47 },
        ],
      },
      syncError: null,
      buyEval: noop, markPassed: noop, markFailed: noop, closeFunded: noop, reopen: noop,
      addTxn: noop, removeTxn: noop, removeAccount: noop, restore: noop,
    },
  }),
};

function render(view: () => ReactElement, share: boolean): string {
  return renderToStaticMarkup(h(ShareModeProvider, { initial: share, children: view() }));
}

// "$" followed by a digit, any euro or CAD amount, or any fixture amount's digits.
const LEAKS = [/\$\s?-?\d/, /C\$/, /€/, /7,314|8,457|4,321|641\.93|187\.59|1,516|213\.47|15,771|14,709|454\.34|137\.29|61\.73|913\.47|3\.97/];

describe('share mode hides every dollar amount', () => {
  for (const [name, view] of Object.entries(views)) {
    it(name, () => {
      const html = render(view, true);
      for (const re of LEAKS) expect(html, `${name} leaked ${re}`).not.toMatch(re);
    });
  }

  it('normal mode still shows dollars (guards against a vacuous test)', () => {
    expect(render(views.balances, false)).toMatch(/\$\d/);
    expect(render(views.tradeTable, false)).toMatch(/\$\d/);
    expect(render(views.propFirms, false)).toMatch(/\$913\.47/);
  });

  it('trade P&L becomes R and risk becomes % of account', () => {
    const html = render(views.tradeTable, true);
    expect(html).toContain('+3.01R');            // 641.93 / 213.47
    expect(html).toContain('2.52%');             // 213.47 / 8457.61
  });
});
