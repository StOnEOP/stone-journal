import type { Payout, Trade } from '@/types/journal';
import { rMultiple } from '@/features/performance/metrics';

type Cell = string | number | boolean | null | undefined;

/** RFC 4180 cell. Text starting with = + - @ is prefixed with ' so spreadsheets don't run it as a formula. */
function cell(v: Cell): string {
  if (v == null) return '';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '';
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: Cell[][]): string {
  return rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}

/** accountLabel maps an account id to its name; the id is kept in account_id. */
export function tradesCsv(trades: readonly Trade[], accountLabel: (id: string) => string = (id) => id): string {
  const header = ['date', 'account', 'account_id', 'asset', 'type', 'direction', 'result', 'followed_rules',
    'risk_usd', 'pnl_usd', 'r_multiple', 'position_open', 'close_pct', 'trade_num', 'notes',
    'setup', 'emotion', 'demons', 'entry_price', 'stop_price', 'exit_price', 'fees_usd', 'chart_url', 'id'];
  return toCsv([header, ...trades.map((t) => {
    const r = rMultiple(t);
    return [t.trade_date, accountLabel(t.account), t.account, t.asset, t.trade_type, t.direction, t.result, t.followed_rules,
      t.risk_usd, t.pnl_usd, r == null ? null : Math.round(r * 100) / 100,
      t.position_open, t.close_pct, t.trade_num, t.notes,
      t.setup, t.emotion, t.demons?.join('; '), t.entry_price, t.stop_price, t.exit_price, t.fees_usd, t.chart_url, t.id];
  })]);
}

export function payoutsCsv(payouts: readonly Payout[], accountLabel: (id: string) => string = (id) => id): string {
  return toCsv([['date', 'account', 'account_id', 'amount_usd', 'source', 'note', 'id'],
    ...payouts.map((p) => [p.date, p.account ? accountLabel(p.account) : '', p.account ?? '', p.amount, p.source, p.note ?? '', p.id])]);
}

/** Save text as a file through a temporary link. Browser only. */
export function downloadCsv(filename: string, text: string): void {
  const url = URL.createObjectURL(new Blob(['﻿', text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
