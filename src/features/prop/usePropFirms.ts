import { useCallback, useEffect, useRef, useState } from 'react';
import { getCloudSetting, setCloudSetting } from '@/lib/api/cloudSettings';
import { EMPTY_PROP_STATE, type PropAccount, type PropState, type PropTxn, type PropTxnType } from '@/features/prop/types';
import { sanitizePropState } from '@/features/prop/propStats';

// Sync: cloud key `journal-prop` (user_settings), mirrored to localStorage.
// Writes happen ONLY on a user action, never as a side effect of loading, so a
// stale or empty local copy can't overwrite the cloud row on page load. Writes
// are not gated on the initial read succeeding (a flaky read must not eat writes).

const CLOUD_KEY = 'journal-prop';
const LOCAL_KEY = 'pq-journal-prop-v1';

function loadLocal(): PropState {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    return raw ? sanitizePropState(JSON.parse(raw)) : EMPTY_PROP_STATE;
  } catch { return EMPTY_PROP_STATE; }
}

function saveLocal(s: PropState) {
  try { localStorage.setItem(LOCAL_KEY, JSON.stringify(s)); } catch { /* quota / blocked */ }
}

function uid(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `p_${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

export interface BuyEvalInput {
  firm: string;
  size: number;
  label?: string;
  date: string;
  fee: number;
  addon?: number;
}

export interface UsePropFirmsResult {
  state: PropState;
  syncError: string | null;
  buyEval: (input: BuyEvalInput) => void;
  markPassed: (id: string, date: string) => void;
  markFailed: (id: string, date: string) => void;
  closeFunded: (id: string, date: string) => void;
  reopen: (id: string) => void;
  addTxn: (accountId: string, type: PropTxnType, amount: number, date: string, note?: string) => void;
  removeTxn: (id: string) => void;
  removeAccount: (id: string) => void;
  /** Put back a previous state (undo). */
  restore: (s: PropState) => void;
}

export function usePropFirms(): UsePropFirmsResult {
  const [state, setState] = useState<PropState>(() => loadLocal());
  const [syncError, setSyncError] = useState<string | null>(null);
  const stateRef = useRef(state);
  const dirtyRef = useRef(false); // a user change happened before the cloud read returned

  useEffect(() => {
    let cancelled = false;
    getCloudSetting<unknown>(CLOUD_KEY)
      .then((remote) => {
        if (cancelled || remote == null || dirtyRef.current) return;
        const s = sanitizePropState(remote);
        stateRef.current = s;
        saveLocal(s);
        setState(s);
      })
      .catch(() => { /* keep local copy; next user change still writes */ });
    return () => { cancelled = true; };
  }, []);

  const commit = useCallback((next: PropState) => {
    dirtyRef.current = true;
    stateRef.current = next;
    saveLocal(next);
    setState(next);
    setCloudSetting(CLOUD_KEY, next)
      .then(() => setSyncError(null))
      .catch((err) => {
        console.warn('[prop] cloud push failed:', err);
        setSyncError('Saved on this device, cloud sync failed. It will retry on your next change.');
      });
  }, []);

  const patchAccount = useCallback((id: string, patch: (a: PropAccount) => PropAccount) => {
    const s = stateRef.current;
    commit({ ...s, accounts: s.accounts.map((a) => (a.id === id ? patch(a) : a)) });
  }, [commit]);

  const buyEval = useCallback((input: BuyEvalInput) => {
    const s = stateRef.current;
    const id = uid();
    const account: PropAccount = {
      id, firm: input.firm.trim(), size: input.size, status: 'evaluation', openedOn: input.date,
      label: input.label?.trim() || undefined,
    };
    const txns: PropTxn[] = [{ id: uid(), accountId: id, date: input.date, type: 'fee', amount: input.fee }];
    if (input.addon && input.addon > 0) {
      txns.push({ id: uid(), accountId: id, date: input.date, type: 'addon', amount: input.addon });
    }
    commit({ accounts: [account, ...s.accounts], txns: [...txns, ...s.txns] });
  }, [commit]);

  const markPassed = useCallback((id: string, date: string) =>
    patchAccount(id, (a) => ({ ...a, status: 'funded', passedOn: date, endedOn: undefined })), [patchAccount]);
  const markFailed = useCallback((id: string, date: string) =>
    patchAccount(id, (a) => ({ ...a, status: 'failed', endedOn: date })), [patchAccount]);
  const closeFunded = useCallback((id: string, date: string) =>
    patchAccount(id, (a) => ({ ...a, status: 'closed', endedOn: date })), [patchAccount]);
  const reopen = useCallback((id: string) =>
    patchAccount(id, (a) => ({ ...a, status: a.passedOn ? 'funded' : 'evaluation', endedOn: undefined })), [patchAccount]);

  const addTxn = useCallback((accountId: string, type: PropTxnType, amount: number, date: string, note?: string) => {
    const s = stateRef.current;
    commit({ ...s, txns: [{ id: uid(), accountId, type, amount, date, note: note?.trim() || undefined }, ...s.txns] });
  }, [commit]);

  const removeTxn = useCallback((id: string) => {
    const s = stateRef.current;
    commit({ ...s, txns: s.txns.filter((t) => t.id !== id) });
  }, [commit]);

  const removeAccount = useCallback((id: string) => {
    const s = stateRef.current;
    commit({ accounts: s.accounts.filter((a) => a.id !== id), txns: s.txns.filter((t) => t.accountId !== id) });
  }, [commit]);

  const restore = useCallback((s: PropState) => commit(s), [commit]);

  return { state, syncError, buyEval, markPassed, markFailed, closeFunded, reopen, addTxn, removeTxn, removeAccount, restore };
}
