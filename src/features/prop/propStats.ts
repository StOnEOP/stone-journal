import type { PropAccount, PropState, PropStatus, PropTxn, PropTxnType } from '@/features/prop/types';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const STATUSES = new Set<PropStatus>(['evaluation', 'funded', 'failed', 'closed']);
const TXN_TYPES = new Set<PropTxnType>(['fee', 'reset', 'addon', 'refund', 'payout']);

export interface PropTotals {
  spent: number;          // fees + resets + add-ons − refunds
  paidOut: number;        // payouts
  net: number;            // paidOut − spent
  roi: number | null;     // net / spent; null when nothing spent
  evaluations: number;    // accounts ever bought
  passed: number;         // reached funded (passedOn set)
  failed: number;
  inEvaluation: number;
  funded: number;         // currently funded
  passRate: number | null; // passed / (passed + failed); null until one is decided
  costPerFunded: number | null; // spent / passed
}

export function txnSign(type: PropTxnType): 'cost' | 'income' | 'refund' {
  return type === 'payout' ? 'income' : type === 'refund' ? 'refund' : 'cost';
}

export function propTotals(accounts: readonly PropAccount[], txns: readonly PropTxn[]): PropTotals {
  const ids = new Set(accounts.map((a) => a.id));
  let spent = 0, paidOut = 0;
  for (const t of txns) {
    if (!ids.has(t.accountId)) continue;
    const kind = txnSign(t.type);
    if (kind === 'income') paidOut += t.amount;
    else if (kind === 'refund') spent -= t.amount;
    else spent += t.amount;
  }
  const passed = accounts.filter((a) => a.passedOn != null).length;
  const failed = accounts.filter((a) => a.status === 'failed').length;
  const net = paidOut - spent;
  return {
    spent,
    paidOut,
    net,
    roi: spent > 0 ? net / spent : null,
    evaluations: accounts.length,
    passed,
    failed,
    inEvaluation: accounts.filter((a) => a.status === 'evaluation').length,
    funded: accounts.filter((a) => a.status === 'funded').length,
    passRate: passed + failed > 0 ? passed / (passed + failed) : null,
    costPerFunded: passed > 0 ? spent / passed : null,
  };
}

export function totalsByFirm(state: PropState): Array<{ firm: string; totals: PropTotals }> {
  const firms = [...new Set(state.accounts.map((a) => a.firm))].sort();
  return firms.map((firm) => {
    const accounts = state.accounts.filter((a) => a.firm === firm);
    const ids = new Set(accounts.map((a) => a.id));
    return { firm, totals: propTotals(accounts, state.txns.filter((t) => ids.has(t.accountId))) };
  });
}

export function accountTotals(accountId: string, txns: readonly PropTxn[]): { spent: number; paidOut: number } {
  let spent = 0, paidOut = 0;
  for (const t of txns) {
    if (t.accountId !== accountId) continue;
    const kind = txnSign(t.type);
    if (kind === 'income') paidOut += t.amount;
    else if (kind === 'refund') spent -= t.amount;
    else spent += t.amount;
  }
  return { spent, paidOut };
}

export function daysBetween(from: string, to: string): number {
  const a = Date.UTC(+from.slice(0, 4), +from.slice(5, 7) - 1, +from.slice(8, 10));
  const b = Date.UTC(+to.slice(0, 4), +to.slice(5, 7) - 1, +to.slice(8, 10));
  return Math.max(0, Math.round((b - a) / 86_400_000));
}

/** "10K", "100K", "1.5M": account size label. No "$": size is a product tier, not money held. */
export function fmtSize(size: number): string {
  if (size >= 1_000_000) return `${+(size / 1_000_000).toFixed(2)}M`;
  if (size >= 1_000) return `${+(size / 1_000).toFixed(1)}K`;
  return String(size);
}

// ─── Sanitizing data read from storage / cloud ───────────────────────────────

export function sanitizePropState(input: unknown): PropState {
  if (!input || typeof input !== 'object') return { accounts: [], txns: [] };
  const r = input as Record<string, unknown>;
  const accounts = (Array.isArray(r.accounts) ? r.accounts : []).flatMap((x): PropAccount[] => {
    if (!x || typeof x !== 'object') return [];
    const a = x as Record<string, unknown>;
    if (typeof a.id !== 'string' || typeof a.firm !== 'string' || !a.firm.trim()) return [];
    if (typeof a.size !== 'number' || !Number.isFinite(a.size) || a.size < 0) return [];
    if (typeof a.status !== 'string' || !STATUSES.has(a.status as PropStatus)) return [];
    if (typeof a.openedOn !== 'string' || !ISO.test(a.openedOn)) return [];
    return [{
      id: a.id,
      firm: a.firm,
      size: a.size,
      status: a.status as PropStatus,
      openedOn: a.openedOn,
      label: typeof a.label === 'string' && a.label ? a.label : undefined,
      passedOn: typeof a.passedOn === 'string' && ISO.test(a.passedOn) ? a.passedOn : undefined,
      endedOn: typeof a.endedOn === 'string' && ISO.test(a.endedOn) ? a.endedOn : undefined,
      note: typeof a.note === 'string' && a.note ? a.note : undefined,
    }];
  });
  const txns = (Array.isArray(r.txns) ? r.txns : []).flatMap((x): PropTxn[] => {
    if (!x || typeof x !== 'object') return [];
    const t = x as Record<string, unknown>;
    if (typeof t.id !== 'string' || typeof t.accountId !== 'string') return [];
    if (typeof t.date !== 'string' || !ISO.test(t.date)) return [];
    if (typeof t.type !== 'string' || !TXN_TYPES.has(t.type as PropTxnType)) return [];
    if (typeof t.amount !== 'number' || !Number.isFinite(t.amount) || t.amount <= 0) return [];
    return [{
      id: t.id, accountId: t.accountId, date: t.date, type: t.type as PropTxnType, amount: t.amount,
      note: typeof t.note === 'string' && t.note ? t.note : undefined,
    }];
  });
  return { accounts, txns };
}
