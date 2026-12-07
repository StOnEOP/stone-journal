// Prop firm tracker. Money only: what was spent on evaluations versus what was
// withdrawn from funded accounts. Prop trades are NOT logged in the trade journal,
// and prop money is NOT part of the trading-account totals.

/** Firm names offered before the user has logged any; their own firms are added from history. */
export const PROP_FIRMS: readonly string[] = [];

/**
 * evaluation → funded (passed) → closed (breached or retired)
 * evaluation → failed
 */
export type PropStatus = 'evaluation' | 'funded' | 'failed' | 'closed';

export interface PropAccount {
  id: string;
  firm: string;            // free-text firm name
  size: number;            // account size in USD, e.g. 10000
  label?: string;          // optional nickname / plan, e.g. "1-step"
  status: PropStatus;
  openedOn: string;        // YYYY-MM-DD, evaluation purchased
  passedOn?: string;       // YYYY-MM-DD, evaluation passed (became funded)
  endedOn?: string;        // YYYY-MM-DD, failed or closed
  note?: string;
}

/** Costs: fee, reset, addon. Income: payout. A refund reduces cost. Amounts are always positive. */
export type PropTxnType = 'fee' | 'reset' | 'addon' | 'refund' | 'payout';

export const PROP_TXN_LABELS: Record<PropTxnType, string> = {
  fee: 'Evaluation fee',
  reset: 'Reset',
  addon: 'Add-on',
  refund: 'Refund',
  payout: 'Payout',
};

export interface PropTxn {
  id: string;
  accountId: string;
  date: string;            // YYYY-MM-DD
  type: PropTxnType;
  amount: number;          // > 0
  note?: string;
}

export interface PropState {
  accounts: PropAccount[];
  txns: PropTxn[];
}

export const EMPTY_PROP_STATE: PropState = { accounts: [], txns: [] };
