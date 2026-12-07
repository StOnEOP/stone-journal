import { useMemo, useState } from 'react';
import type { BuyEvalInput } from '@/features/prop/usePropFirms';
import { PROP_TXN_LABELS, type PropAccount, type PropState, type PropTxnType } from '@/features/prop/types';
import { fmtSize } from '@/features/prop/propStats';
import { useShareMode } from '@/features/share-mode/context';
import { SHARE_BLUR } from '@/lib/format';
import { Modal, PrimaryButton, Segmented, TextButton } from '@/ui/primitives';
import { inputClass } from '@/ui/classes';

export type PropEntryMode =
  | { kind: 'buy' }
  | { kind: 'payout'; accountId?: string }
  | { kind: 'cost'; accountId: string };

interface Props {
  mode: PropEntryMode;
  state: PropState;
  firms: string[];
  today: string;
  onBuy: (input: BuyEvalInput) => void;
  onTxn: (accountId: string, type: PropTxnType, amount: number, date: string, note?: string) => void;
  onClose: () => void;
}

const SIZE_CHIPS = [5000, 10000, 25000, 50000, 100000];
const COST_TYPES: PropTxnType[] = ['reset', 'addon', 'fee', 'refund'];
const OTHER = '__other__';

function label(a: PropAccount) {
  return `${a.firm} ${fmtSize(a.size)}${a.label ? `, ${a.label}` : ''} (since ${a.openedOn})`;
}

export function PropEntryDialog({ mode, state, firms, today, onBuy, onTxn, onClose }: Props) {
  const { shareMode } = useShareMode();

  // Smart defaults: the most recent purchase.
  const last = state.accounts[0];
  const lastFee = (firm: string, size: number) => {
    const acc = state.accounts.find((a) => a.firm === firm && a.size === size);
    return acc ? state.txns.find((t) => t.accountId === acc.id && t.type === 'fee')?.amount : undefined;
  };

  const [firmChoice, setFirmChoice] = useState<string>(last?.firm ?? firms[0] ?? OTHER);
  const [otherFirm, setOtherFirm] = useState('');
  const [size, setSize] = useState<string>(last ? String(last.size) : '10000');
  const [fee, setFee] = useState<string>(() => {
    const f = last ? lastFee(last.firm, last.size) : undefined;
    return f != null ? String(f) : '';
  });
  const [addon, setAddon] = useState('');
  const [nickname, setNickname] = useState('');

  const fundedAccounts = useMemo(() => state.accounts.filter((a) => a.status === 'funded'), [state.accounts]);
  const [accountId, setAccountId] = useState<string>(
    mode.kind === 'buy' ? '' : mode.accountId ?? fundedAccounts[0]?.id ?? '',
  );
  const [costType, setCostType] = useState<PropTxnType>('reset');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const firm = firmChoice === OTHER ? otherFirm.trim() : firmChoice;
  const fixedAccount = mode.kind === 'cost' ? state.accounts.find((a) => a.id === mode.accountId) : undefined;

  function pickFirmOrSize(nextFirm: string, nextSize: string) {
    // Re-default the fee when firm/size changes, if a past purchase matches.
    const f = lastFee(nextFirm, Number(nextSize));
    if (f != null) setFee(String(f));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!date) { setError('Pick a date'); return; }
    if (mode.kind === 'buy') {
      const s = Number(size), f = Number(fee), ad = addon.trim() ? Number(addon) : 0;
      if (!firm) { setError('Enter the firm name'); return; }
      if (!Number.isFinite(s) || s <= 0) { setError('Account size must be a positive number'); return; }
      if (!Number.isFinite(f) || f <= 0) { setError('Enter the evaluation fee you paid'); return; }
      if (!Number.isFinite(ad) || ad < 0) { setError('Add-on must be 0 or more'); return; }
      onBuy({ firm, size: s, fee: f, addon: ad, date, label: nickname });
      return;
    }
    const amt = Number(amount);
    if (!accountId) { setError('Pick an account'); return; }
    if (!Number.isFinite(amt) || amt <= 0) { setError('Amount must be a positive number'); return; }
    onTxn(accountId, mode.kind === 'payout' ? 'payout' : costType, amt, date, note);
  }

  const title = mode.kind === 'buy' ? 'Buy evaluation' : mode.kind === 'payout' ? 'Log payout' : 'Add cost';

  return (
    <Modal
      title={title}
      onClose={onClose}
      width="w-[440px]"
      footer={
        <>
          <TextButton onClick={onClose}>Cancel</TextButton>
          <PrimaryButton type="submit" form="prop-entry">
            {mode.kind === 'buy' ? 'Add evaluation' : mode.kind === 'payout' ? 'Log payout' : 'Add cost'}
          </PrimaryButton>
        </>
      }
    >
      <form id="prop-entry" onSubmit={submit} className={`space-y-4 ${shareMode ? SHARE_BLUR : ''}`}>
        {mode.kind === 'buy' && (
          <>
            <Field label="Firm">
              <select
                value={firmChoice}
                onChange={(e) => { setFirmChoice(e.target.value); pickFirmOrSize(e.target.value, size); }}
                className={inputClass}
              >
                {firms.map((f) => <option key={f} value={f}>{f}</option>)}
                <option value={OTHER}>Other…</option>
              </select>
              {firmChoice === OTHER && (
                <input autoFocus value={otherFirm} onChange={(e) => setOtherFirm(e.target.value)} placeholder="Firm name" className={`${inputClass} mt-2`} />
              )}
            </Field>
            <Field label="Account size (USD)">
              <input type="number" min="0" step="1" value={size} onChange={(e) => { setSize(e.target.value); pickFirmOrSize(firm, e.target.value); }} className={inputClass} />
              <div className="mt-2">
                <Segmented
                  label="Common sizes"
                  options={SIZE_CHIPS.map((v) => ({ value: String(v), label: fmtSize(v) }))}
                  value={SIZE_CHIPS.includes(Number(size)) ? String(Number(size)) : ''}
                  onChange={(v) => { setSize(v); pickFirmOrSize(firm, v); }}
                />
              </div>
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Fee paid (USD)">
                <input type="number" min="0" step="0.01" value={fee} onChange={(e) => setFee(e.target.value)} className={inputClass} autoFocus={!!last} />
              </Field>
              <Field label="Add-ons (optional)">
                <input type="number" min="0" step="0.01" value={addon} onChange={(e) => setAddon(e.target.value)} placeholder="e.g. 90% split" className={inputClass} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Date bought">
                <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} className={inputClass} />
              </Field>
              <Field label="Nickname (optional)">
                <input value={nickname} onChange={(e) => setNickname(e.target.value)} placeholder="e.g. 1-step" className={inputClass} />
              </Field>
            </div>
          </>
        )}

        {mode.kind !== 'buy' && (
          <>
            <Field label="Account">
              {fixedAccount ? (
                <p className="py-1 text-fg">{label(fixedAccount)}</p>
              ) : (
                <select value={accountId} onChange={(e) => setAccountId(e.target.value)} className={inputClass}>
                  {fundedAccounts.map((a) => <option key={a.id} value={a.id}>{label(a)}</option>)}
                </select>
              )}
            </Field>
            {mode.kind === 'cost' && (
              <Field label="Type">
                <select value={costType} onChange={(e) => setCostType(e.target.value as PropTxnType)} className={inputClass}>
                  {COST_TYPES.map((t) => <option key={t} value={t}>{PROP_TXN_LABELS[t]}</option>)}
                </select>
              </Field>
            )}
            <div className="grid grid-cols-2 gap-4">
              <Field label={mode.kind === 'payout' ? 'Amount received (USD)' : 'Amount (USD)'}>
                <input type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className={inputClass} autoFocus />
              </Field>
              <Field label="Date">
                <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} className={inputClass} />
              </Field>
            </div>
            <Field label="Note (optional)">
              <input value={note} onChange={(e) => setNote(e.target.value)} className={inputClass} />
            </Field>
          </>
        )}

        {error && <p role="alert" className="text-[12px] text-down">{error}</p>}
      </form>
    </Modal>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-fg-3">{label}</p>
      {children}
    </div>
  );
}
