/**
 * Trading accounts are user-defined (Setup > Accounts). A trade stores the
 * account's id, which never changes, so renaming an account never touches trades.
 * Nado and Hyperliquid keep their original ids ('nado', 'hyperliquid').
 */
export type Account = string;

export const ACCOUNT_TYPES = [
  { key: 'perps', label: 'Perps' },
  { key: 'spot', label: 'Spot' },
  { key: 'futures', label: 'Futures' },
  { key: 'stocks', label: 'Stocks' },
  { key: 'other', label: 'Other' },
] as const;

export type AccountType = (typeof ACCOUNT_TYPES)[number]['key'];

export interface AccountDef {
  id: string;
  name: string;
  type: AccountType;
  startingBalance: number;
  /** Hidden from the trade form and new entries; history still counts. */
  archived: boolean;
}

export type TradeType = 'scalp' | 'swing';
export type Direction = 'long' | 'short';
export type TradeResult = 'win' | 'loss' | 'be';

export interface Trade {
  id: string;
  trade_date: string;          // YYYY-MM-DD
  account: Account;
  asset: string;
  trade_num: number | null;
  trade_type: TradeType;
  direction: Direction;
  result: TradeResult;
  followed_rules: boolean;
  risk_usd: number;
  pnl_usd: number;
  notes: string | null;
  // Partial profit-taking: when true, only part of the position was closed and
  // the rest is still running. close_pct is the % of the position closed (1–100),
  // or null if not specified.
  position_open: boolean;
  close_pct: number | null;
  // Optional detail (step 4). Absent on rows from before the migration, so
  // every reader treats undefined and null the same. None of these change P&L.
  setup?: string | null;            // free-text setup tag, e.g. "VWAP reclaim"
  demons?: DemonKey[] | null;       // mistakes made on this trade
  entry_price?: number | null;
  stop_price?: number | null;
  exit_price?: number | null;
  chart_url?: string | null;        // http(s) link to a chart screenshot
  emotion?: Emotion | null;
  fees_usd?: number | null;         // for reference; pnl_usd stays as entered
  created_at?: string;
  updated_at?: string;
}

export const EMOTIONS = [
  { key: 'calm', label: 'Calm' },
  { key: 'confident', label: 'Confident' },
  { key: 'impatient', label: 'Impatient' },
  { key: 'fomo', label: 'FOMO' },
  { key: 'fearful', label: 'Fearful' },
  { key: 'revenge', label: 'Revenge' },
  { key: 'tired', label: 'Tired' },
  { key: 'bored', label: 'Bored' },
] as const;

export type Emotion = (typeof EMOTIONS)[number]['key'];

export const EMOTION_LABELS = Object.fromEntries(EMOTIONS.map((e) => [e.key, e.label])) as Record<Emotion, string>;

export type TradeDraft = Omit<Trade, 'id' | 'created_at' | 'updated_at'>;

/**
 * The two accounts the journal had before accounts became user-defined. Only
 * used to migrate the original { nado: {...}, hyperliquid: {...} } config.
 */
export const LEGACY_ACCOUNTS = [
  { id: 'nado', name: 'Nado', type: 'perps' as const, startingBalance: 0, archived: false },
  { id: 'hyperliquid', name: 'Hyperliquid', type: 'perps' as const, startingBalance: 0, archived: false },
];

export const DEFAULT_JOURNAL_NAME = 'PQ Journal';
export const MAX_JOURNAL_NAME = 40;

export interface JournalConfig {
  /** Shown in the top bar, browser tab and sign-in screen. Editable in Setup. */
  name: string;
  /** Ordered: this order drives the balances table and every account picker. */
  accounts: AccountDef[];
  maxScalpsPerDay: number;
  /** Stop-trading line: total realized loss across accounts in one day, USD. null = off. */
  maxDailyLoss: number | null;
  /** Second currency for the balances total (ISO code, e.g. "EUR"). null = USD only. */
  homeCurrency: string | null;
}

export interface Payout {
  id: string;          // local uuid
  date: string;        // YYYY-MM-DD
  amount: number;      // positive = deposit/received, negative = withdrawal
  source: string;      // free-text label, e.g., "FTMO", "Topstep"
  note?: string;
  // When set, the payout is cash flow against that trading account (deposit/withdrawal).
  // When undefined, it's a "spot" external payout (e.g., prop firm income) — unchanged behavior.
  account?: Account;
}

export const DEMONS = [
  { key: 'poor_risk_reward',   label: 'Poor risk/reward trade' },
  { key: 'entered_too_soon',   label: 'Entered too soon' },
  { key: 'entered_too_late',   label: 'Entered too late' },
  { key: 'exited_too_soon',    label: 'Exited too soon' },
  { key: 'exited_too_late',    label: 'Exited too late' },
  { key: 'trade_not_in_plan',  label: 'Trade not in plan' },
  { key: 'didnt_take_planned', label: "Didn't take planned trade" },
  { key: 'bet_too_large',      label: 'Bet too large' },
  { key: 'bet_too_small',      label: 'Bet too small' },
] as const;

export type DemonKey = (typeof DEMONS)[number]['key'];

export const DEMON_STOP_THRESHOLD = 8;

export interface DemonState {
  counts: Partial<Record<DemonKey, number>>;
  resetAt: string | null;   // YYYY-MM-DD of last reset
}

export const DEFAULT_DEMON_STATE: DemonState = { counts: {}, resetAt: null };

export const DEFAULT_JOURNAL_CONFIG: JournalConfig = {
  // A fresh install starts with no accounts; the user adds theirs in Setup.
  accounts: [],
  maxScalpsPerDay: 3,
  maxDailyLoss: null,
  name: DEFAULT_JOURNAL_NAME,
  homeCurrency: null,
};

/**
 * Currencies the balances total can be shown in: the ones the free
 * exchange-rate source (Frankfurter, European Central Bank rates) publishes.
 */
export const HOME_CURRENCIES = [
  'AUD', 'BGN', 'BRL', 'CAD', 'CHF', 'CNY', 'CZK', 'DKK', 'EUR', 'GBP', 'HKD', 'HUF', 'IDR', 'ILS', 'INR',
  'ISK', 'JPY', 'KRW', 'MXN', 'MYR', 'NOK', 'NZD', 'PHP', 'PLN', 'RON', 'SEK', 'SGD', 'THB', 'TRY', 'ZAR',
] as const;
