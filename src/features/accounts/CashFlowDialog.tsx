import { useState } from 'react';
import type { Account, JournalConfig, Payout } from '@/types/journal';
import { accountDef, accountName, activeAccounts } from '@/features/accounts/accounts';
import { fileSlug } from '@/features/settings/journalName';
import { Field, Input, Modal, PrimaryButton, Select, TextButton } from '@/ui/primitives';
import { cx } from '@/ui/classes';
import { useShareMode } from '@/features/share-mode/context';
import { Money } from '@/ui/Money';
import { SHARE_BLUR } from '@/lib/format';
import { downloadCsv, payoutsCsv } from '@/features/trades/csv';

interface Props {
  payouts: readonly Payout[];
  config: JournalConfig;
  onAdd: (entry: Omit<Payout, 'id'>) => void;
  /** Removes now; the page offers Undo. */
  onRemove: (payout: Payout) => void;
  onClose: () => void;
}

const TODAY = () => new Date().toISOString().slice(0, 10);

export function CashFlowDialog({ payouts, config, onAdd, onRemove, onClose }: Props) {
  const [date, setDate] = useState<string>(TODAY());
  const [amount, setAmount] = useState<string>('');
  const [source, setSource] = useState<string>('');
  const [note, setNote] = useState<string>('');
  // Default to the account used most recently.
  const active = activeAccounts(config);
  const [account, setAccount] = useState<Account>(() => {
    const last = payouts.find((p) => p.account && active.some((a) => a.id === p.account))?.account;
    return last ?? active[0]?.id ?? '';
  });
  const { shareMode } = useShareMode();
  const [error, setError] = useState<string | null>(null);

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const amt = parseFloat(amount);
    if (!account) { setError('Add a trading account in Settings first'); return; }
    if (!Number.isFinite(amt) || amt === 0) { setError('Enter a non-zero amount (use - for withdrawal)'); return; }
    onAdd({
      date,
      amount: amt,
      source: source.trim(),
      note: note.trim() ? note.trim() : undefined,
      account,
    });
    setAmount(''); setSource(''); setNote('');
  }

  const total = payouts.reduce((s, p) => s + p.amount, 0);

  const label = (id?: string) => (id ? `${accountName(config, id)}${accountDef(config, id)?.archived ? ' (archived)' : ''}` : 'No account');
  const th = 'py-2 pr-3 last:pr-0 font-normal text-fg-3 border-b border-rule-2 whitespace-nowrap text-left';
  const td = 'py-2 pr-3 last:pr-0 border-b border-rule whitespace-nowrap';

  return (
    <Modal
      title="Deposits & withdrawals"
      description="Cash moved in or out of a trading account. Use a negative amount to withdraw. These change the balance, never P&L or returns."
      onClose={onClose}
      width="w-[680px]"
      footer={
        <>
          <TextButton
            onClick={() => downloadCsv(`${fileSlug(config.name)}-cash-flow-${new Date().toISOString().slice(0, 10)}.csv`, payoutsCsv(payouts, (id) => accountName(config, id)))}
            disabled={payouts.length === 0}
            title="Download every deposit and withdrawal as CSV (full values, for your records)"
            className="mr-auto"
          >Export CSV</TextButton>
          <PrimaryButton onClick={onClose}>Done</PrimaryButton>
        </>
      }
    >
      <p className="mb-4 text-fg-2">Net <span className="text-fg"><Money usd={total} signed /></span></p>

      <form onSubmit={handleAdd} className={cx('grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-3 items-end pb-5 border-b border-rule', shareMode && SHARE_BLUR)}>
        <Field label="Date"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Amount"><Input type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="-100 to subtract" /></Field>
        <Field label="Account">
          <Select value={account} onChange={(e) => setAccount(e.target.value)} disabled={active.length === 0}>
            {active.length === 0 && <option value="">No accounts</option>}
            {active.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </Select>
        </Field>
        <Field label="Source"><Input value={source} onChange={(e) => setSource(e.target.value)} placeholder="e.g. Bank transfer" /></Field>
        <Field label="Note (optional)" className="col-span-2 sm:col-span-3"><Input value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        <PrimaryButton type="submit" className="h-8">Add</PrimaryButton>
        {error && <p role="alert" className="col-span-full text-[12px] text-down">{error}</p>}
      </form>

      {payouts.length === 0 ? (
        <p className="py-6 text-fg-3">No deposits or withdrawals yet.</p>
      ) : (
        <div className="max-h-[40vh] overflow-y-auto">
          <table className="w-full">
            <thead className="sticky top-0 bg-bg">
              <tr>
                <th className={th}>Date</th><th className={th}>Account</th><th className={th}>Source</th><th className={th}>Note</th>
                <th className={cx(th, 'text-right')}>Amount</th><th className={th}><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {payouts.map((p) => (
                <tr key={p.id}>
                  <td className={cx(td, 'text-fg-2')}>{p.date}</td>
                  <td className={cx(td, p.account ? 'text-fg' : 'text-fg-3', p.account && !accountDef(config, p.account) && 'text-warn')}>{label(p.account)}</td>
                  <td className={cx(td, 'text-fg-2')}>{p.source || '—'}</td>
                  <td className={cx(td, 'text-fg-3 max-w-[160px] truncate')}>{p.note ?? ''}</td>
                  <td className={cx(td, 'text-right')}><Money usd={p.amount} signed /></td>
                  <td className={cx(td, 'text-right')}><TextButton danger onClick={() => onRemove(p)}>Delete</TextButton></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  );
}
