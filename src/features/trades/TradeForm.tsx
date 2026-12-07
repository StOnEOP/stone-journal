import { useEffect, useMemo, useState } from 'react';
import {
  type Account,
  type JournalConfig,
  type Direction,
  type Trade,
  type TradeDraft,
  type TradeResult,
  type TradeType,
  DEMONS,
  EMOTIONS,
  type DemonKey,
  type Emotion,
} from '@/types/journal';
import { useShareMode } from '@/features/share-mode/context';
import { fmtR, SHARE_BLUR } from '@/lib/format';
import { priceR, stopOnWrongSide } from '@/features/performance/metrics';
import { accountDef, accountName, activeAccounts } from '@/features/accounts/accounts';
import { Check, Modal, Pick, PrimaryButton, Select, TextButton } from '@/ui/primitives';
import { cx, inputClass } from '@/ui/classes';

interface Props {
  initial?: Trade;
  config: JournalConfig;
  defaultAccount?: Account;
  defaultDate?: string;
  maxScalpsPerDay: number;
  scalpsForDay: (account: Account, date: string) => number;
  /** Setups used before, most recent first, offered as suggestions. */
  knownSetups?: string[];
  /** Realized P&L already booked on a date (all accounts), for the daily loss warning. */
  dayPnL?: (date: string) => number;
  maxDailyLoss?: number | null;
  onSubmit: (draft: TradeDraft) => Promise<void>;
  onCancel: () => void;
}

const TODAY = () => new Date().toISOString().slice(0, 10);

export function TradeForm({
  initial,
  config,
  defaultAccount = '',
  defaultDate,
  maxScalpsPerDay,
  scalpsForDay,
  knownSetups = [],
  dayPnL,
  maxDailyLoss = null,
  onSubmit,
  onCancel,
}: Props) {
  const [trade_date, setDate] = useState<string>(initial?.trade_date ?? defaultDate ?? TODAY());
  const [account, setAccount] = useState<Account>(initial?.account ?? defaultAccount ?? activeAccounts(config)[0]?.id ?? '');
  const [asset, setAsset] = useState(initial?.asset ?? '');
  const [trade_type, setTradeType] = useState<TradeType>(initial?.trade_type ?? 'scalp');
  const [direction, setDirection] = useState<Direction>(initial?.direction ?? 'long');
  const [result, setResult] = useState<TradeResult>(initial?.result ?? 'win');
  const [followed_rules, setFollowedRules] = useState<boolean>(initial?.followed_rules ?? true);
  const [risk_usd, setRisk] = useState<string>(initial ? String(initial.risk_usd) : '');
  const [pnl_usd, setPnL] = useState<string>(initial ? String(initial.pnl_usd) : '');
  const [position_open, setPositionOpen] = useState<boolean>(initial?.position_open ?? false);
  const [close_pct, setClosePct] = useState<string>(initial?.close_pct != null ? String(initial.close_pct) : '');
  const [notes, setNotes] = useState<string>(initial?.notes ?? '');
  // Optional detail
  const numStr = (v: number | null | undefined) => (v != null ? String(v) : '');
  const [setup, setSetup] = useState(initial?.setup ?? '');
  const [emotion, setEmotion] = useState<Emotion | null>(initial?.emotion ?? null);
  const [demons, setDemons] = useState<DemonKey[]>(initial?.demons ?? []);
  const [entry, setEntry] = useState(numStr(initial?.entry_price));
  const [stop, setStop] = useState(numStr(initial?.stop_price));
  const [exit, setExit] = useState(numStr(initial?.exit_price));
  const [chartUrl, setChartUrl] = useState(initial?.chart_url ?? '');
  const [fees, setFees] = useState(numStr(initial?.fees_usd));
  const hasDetail = !!(initial && (initial.setup || initial.emotion || initial.demons?.length || initial.entry_price != null ||
    initial.stop_price != null || initial.exit_price != null || initial.chart_url || initial.fees_usd != null));
  const [showDetail, setShowDetail] = useState(hasDetail);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { shareMode } = useShareMode();

  // Auto-derived trade_num: 1 + count of same date+account already logged
  // (excluding the trade we're editing).
  const scalpCount = useMemo(() => scalpsForDay(account, trade_date), [account, trade_date, scalpsForDay]);

  useEffect(() => { setError(null); }, [trade_date, account, asset, trade_type, direction, result, risk_usd, pnl_usd]);

  const isEditing = !!initial;
  const overScalpLimit = trade_type === 'scalp' && !isEditing && scalpCount >= maxScalpsPerDay;
  const bookedToday = dayPnL ? dayPnL(trade_date) - (isEditing && initial.trade_date === trade_date ? initial.pnl_usd : 0) : 0;
  const overDailyLoss = maxDailyLoss != null && !isEditing && bookedToday <= -maxDailyLoss;

  const optNum = (v: string) => (v.trim() === '' ? null : parseFloat(v));
  const pricesR = priceR({ entry_price: optNum(entry), stop_price: optNum(stop), exit_price: optNum(exit) });
  const e = optNum(entry), st = optNum(stop);
  const wrongStop = e != null && st != null && Number.isFinite(e) && Number.isFinite(st) && stopOnWrongSide(direction, e, st);
  const detailCount = [setup.trim(), emotion, demons.length, entry, stop, exit, chartUrl.trim(), fees].filter(Boolean).length;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!account) { setError('Pick an account'); return; }
    if (!asset.trim()) { setError('Asset is required'); return; }
    const risk = parseFloat(risk_usd);
    const pnl = parseFloat(pnl_usd);
    if (!Number.isFinite(risk)) { setError('Risk must be a number'); return; }
    if (!Number.isFinite(pnl)) { setError('P&L must be a number'); return; }

    let closePct: number | null = null;
    if (position_open && close_pct.trim() !== '') {
      const pct = parseFloat(close_pct);
      if (!Number.isFinite(pct) || pct <= 0 || pct > 100) {
        setError('% closed must be between 1 and 100');
        return;
      }
      closePct = pct;
    }

    const prices = { entry_price: optNum(entry), stop_price: optNum(stop), exit_price: optNum(exit), fees_usd: optNum(fees) };
    for (const [k, v] of Object.entries(prices)) {
      if (v != null && (!Number.isFinite(v) || v < 0 || (k !== 'fees_usd' && v === 0))) {
        setShowDetail(true);
        setError(`${k === 'fees_usd' ? 'Fees' : k.replace('_price', '').replace(/^./, (c) => c.toUpperCase()) + ' price'} must be a positive number`);
        return;
      }
    }
    const link = chartUrl.trim();
    if (link && !/^https?:\/\/\S+$/i.test(link)) {
      setShowDetail(true);
      setError('Chart link must start with http:// or https://');
      return;
    }
    if (setup.trim().length > 40) { setShowDetail(true); setError('Setup name must be 40 characters or fewer'); return; }

    const draft: TradeDraft = {
      trade_date,
      account,
      asset: asset.trim().toUpperCase(),
      trade_num: null,    // reserved for future use; auto-display uses scalpCount
      trade_type,
      direction,
      result,
      followed_rules,
      risk_usd: risk,
      pnl_usd: pnl,
      position_open,
      close_pct: position_open ? closePct : null,
      notes: notes.trim() ? notes.trim() : null,
      setup: setup.trim() || null,
      emotion,
      demons: demons.length ? demons : null,
      ...prices,
      chart_url: link || null,
    };

    try {
      setSubmitting(true);
      await onSubmit(draft);
    } catch (e) {
      setError((e instanceof Error ? e.message : null) ?? 'Failed to save');
    } finally {
      setSubmitting(false);
    }
  }

  // Active accounts, plus this trade's own account if it has since been archived or removed.
  const accountChoices = activeAccounts(config).map((a) => ({ id: a.id, label: a.name }));
  if (account && !accountChoices.some((a) => a.id === account)) {
    accountChoices.push({ id: account, label: `${accountName(config, account)}${accountDef(config, account)?.archived ? ' (archived)' : ''}` });
  }

  return (
    <Modal
      title={isEditing ? 'Edit trade' : 'Add trade'}
      onClose={onCancel}
      width="w-[560px]"
      footer={
        <>
          <TextButton onClick={onCancel}>Cancel</TextButton>
          <PrimaryButton type="submit" form="trade-form" disabled={submitting}>
            {submitting ? 'Saving...' : isEditing ? 'Save' : 'Add trade'}
          </PrimaryButton>
        </>
      }
    >
      <form id="trade-form" onSubmit={handleSubmit} className={shareMode ? SHARE_BLUR : ''}>
        <div className="grid grid-cols-2 gap-x-4 gap-y-4">
          <Field label="Date">
            <input type="date" value={trade_date} onChange={(e) => setDate(e.target.value)} className={inputClass} required />
          </Field>

          <Field label="Account">
            <Select value={account} onChange={(e) => setAccount(e.target.value)}>
              {accountChoices.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
            </Select>
          </Field>

          <Field label="Asset">
            <input type="text" value={asset} onChange={(e) => setAsset(e.target.value)} placeholder="BTCUSDT" className={inputClass} required />
          </Field>

          <Field label={<>Type{trade_type === 'scalp' && <span className="text-fg-3">, {scalpCount}/{maxScalpsPerDay} scalps today</span>}</>}>
            <Pick label="Type" options={[{ value: 'scalp', label: 'Scalp' }, { value: 'swing', label: 'Swing' }]} value={trade_type} onChange={(v) => setTradeType(v as TradeType)} />
          </Field>

          <Field label="Side">
            <Pick label="Side" options={[{ value: 'long', label: 'Long' }, { value: 'short', label: 'Short' }]} value={direction} onChange={(v) => setDirection(v as Direction)} />
          </Field>

          <Field label="Result">
            <Pick label="Result" options={[{ value: 'win', label: 'Win' }, { value: 'loss', label: 'Loss' }, { value: 'be', label: 'Break even' }]} value={result} onChange={(v) => setResult(v as TradeResult)} />
          </Field>

          <Field label="Risk $">
            <input type="number" step="0.01" value={risk_usd} onChange={(e) => setRisk(e.target.value)} className={inputClass} required />
          </Field>

          <Field label="P&L $">
            <input type="number" step="0.01" value={pnl_usd} onChange={(e) => setPnL(e.target.value)} className={inputClass} required />
          </Field>

          <div className="col-span-2 flex flex-wrap gap-x-6 gap-y-2">
            <Check checked={followed_rules} onChange={setFollowedRules}>Followed rules</Check>
            <Check checked={position_open} onChange={setPositionOpen}>Partial close, position still open</Check>
          </div>

          {position_open && (
            <Field label="% of position closed">
              <input type="number" step="1" min="1" max="100" value={close_pct} onChange={(e) => setClosePct(e.target.value)} placeholder="30" className={inputClass} />
            </Field>
          )}

          <Field label="Notes" full>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Optional" className={cx(inputClass, 'h-auto py-2 resize-none')} />
          </Field>
        </div>

        {/* Optional detail: collapsed by default so quick logging stays quick. */}
        <div className="mt-5 pt-3 border-t border-rule">
          <TextButton onClick={() => setShowDetail((v) => !v)} aria-expanded={showDetail}>
            <span aria-hidden className="inline-block w-3">{showDetail ? '−' : '+'}</span>
            Details (optional){detailCount > 0 && !showDetail ? `, ${detailCount} set` : ''}
          </TextButton>
          {showDetail && (
            <div className="grid grid-cols-2 gap-x-4 gap-y-4 mt-4">
              <Field label="Setup">
                <input type="text" list="journal-setups" value={setup} onChange={(e) => setSetup(e.target.value)} maxLength={40} placeholder="e.g. VWAP reclaim" className={inputClass} />
                <datalist id="journal-setups">
                  {knownSetups.map((s) => <option key={s} value={s} />)}
                </datalist>
              </Field>
              <Field label="Chart link">
                <input type="url" value={chartUrl} onChange={(e) => setChartUrl(e.target.value)} placeholder="https://www.tradingview.com/x/..." className={inputClass} />
              </Field>
              <Field label="Entry">
                <input type="number" step="any" min="0" value={entry} onChange={(e) => setEntry(e.target.value)} className={inputClass} />
              </Field>
              <Field label="Stop">
                <input type="number" step="any" min="0" value={stop} onChange={(e) => setStop(e.target.value)} className={inputClass} />
              </Field>
              <Field label="Exit">
                <input type="number" step="any" min="0" value={exit} onChange={(e) => setExit(e.target.value)} className={inputClass} />
              </Field>
              <Field label="Fees $ (reference only)">
                <input type="number" step="0.01" min="0" value={fees} onChange={(e) => setFees(e.target.value)} className={inputClass} />
              </Field>
              {(pricesR != null || wrongStop) && (
                <p className="col-span-2 -mt-2 text-[12px] text-fg-3">
                  {wrongStop
                    ? <span className="text-warn">Stop is on the wrong side of entry for a {direction}.</span>
                    : <>Prices imply <span className="text-fg">{fmtR(pricesR!)}</span>. P&amp;L stays as you entered it.</>}
                </p>
              )}

              <Field label="Emotion" full>
                <div role="radiogroup" aria-label="Emotion" className="flex flex-wrap gap-x-4 gap-y-1.5">
                  {EMOTIONS.map((x) => {
                    const on = emotion === x.key;
                    return (
                      <button
                        key={x.key}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => setEmotion((cur) => (cur === x.key ? null : x.key))}
                        className={cx('py-0.5 border-b', on ? 'text-fg border-accent' : 'text-fg-3 border-transparent hover:text-fg')}
                      >{x.label}</button>
                    );
                  })}
                </div>
              </Field>
              <Field label="Demons on this trade" full>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5">
                  {DEMONS.map((d) => (
                    <Check
                      key={d.key}
                      checked={demons.includes(d.key)}
                      onChange={(on) => setDemons((cur) => (on ? [...cur, d.key] : cur.filter((k) => k !== d.key)))}
                    >{d.label}</Check>
                  ))}
                </div>
              </Field>
            </div>
          )}
        </div>

        {overDailyLoss && (
          <p className="mt-4 text-down">Daily max loss already hit for {trade_date}. Your rule says stop for the day.</p>
        )}
        {overScalpLimit && (
          <p className="mt-4 text-warn">This is over your max scalps per day for {accountName(config, account)} ({scalpCount}/{maxScalpsPerDay}).</p>
        )}
        {error && <p role="alert" className="mt-4 text-down">{error}</p>}
      </form>
    </Modal>
  );
}

/** Label above a control. The label is a <div>, not a <label>, because some controls are button groups. */
function Field({ label, children, full = false }: { label: React.ReactNode; children: React.ReactNode; full?: boolean }) {
  return (
    <div className={full ? 'col-span-2' : ''}>
      <div className="mb-1.5 text-fg-3">{label}</div>
      {children}
    </div>
  );
}
