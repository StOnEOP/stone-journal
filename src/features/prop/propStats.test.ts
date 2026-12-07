import { describe, expect, it } from 'vitest';
import { accountTotals, daysBetween, fmtSize, propTotals, sanitizePropState, totalsByFirm } from '@/features/prop/propStats';
import type { PropAccount, PropTxn } from '@/features/prop/types';

const accounts: PropAccount[] = [
  { id: 'a', firm: 'Firm A', size: 10000, status: 'funded', openedOn: '2026-10-01', passedOn: '2026-10-10' },
  { id: 'b', firm: 'Firm A', size: 10000, status: 'failed', openedOn: '2026-10-02', endedOn: '2026-10-05' },
  { id: 'c', firm: 'Firm B', size: 5000, status: 'evaluation', openedOn: '2026-11-01' },
  { id: 'd', firm: 'Firm B', size: 5000, status: 'closed', openedOn: '2026-09-01', passedOn: '2026-09-20', endedOn: '2026-10-20' },
];

const txns: PropTxn[] = [
  { id: '1', accountId: 'a', date: '2026-10-01', type: 'fee', amount: 100 },
  { id: '2', accountId: 'a', date: '2026-10-01', type: 'addon', amount: 20 },
  { id: '3', accountId: 'b', date: '2026-10-02', type: 'fee', amount: 100 },
  { id: '4', accountId: 'c', date: '2026-11-01', type: 'fee', amount: 60 },
  { id: '5', accountId: 'd', date: '2026-09-01', type: 'fee', amount: 60 },
  { id: '6', accountId: 'a', date: '2026-11-01', type: 'payout', amount: 500 },
  { id: '7', accountId: 'd', date: '2026-10-01', type: 'payout', amount: 200 },
  { id: '8', accountId: 'd', date: '2026-10-02', type: 'refund', amount: 60 },
  { id: '9', accountId: 'gone', date: '2026-10-02', type: 'payout', amount: 9999 }, // orphan: ignored
];

describe('propTotals', () => {
  const t = propTotals(accounts, txns);

  it('nets spend against payouts, with refunds reducing spend', () => {
    expect(t.spent).toBe(100 + 20 + 100 + 60 + 60 - 60);
    expect(t.paidOut).toBe(700);
    expect(t.net).toBe(700 - 280);
    expect(t.roi).toBeCloseTo(420 / 280);
  });

  it('counts passed as accounts that ever got funded, including closed ones', () => {
    expect(t.evaluations).toBe(4);
    expect(t.passed).toBe(2);
    expect(t.failed).toBe(1);
    expect(t.inEvaluation).toBe(1);
    expect(t.funded).toBe(1);
    expect(t.passRate).toBeCloseTo(2 / 3);
    expect(t.costPerFunded).toBe(140);
  });

  it('has no ratios before anything is spent or decided', () => {
    const empty = propTotals([], []);
    expect(empty.roi).toBeNull();
    expect(empty.passRate).toBeNull();
    expect(empty.costPerFunded).toBeNull();
  });
});

describe('helpers', () => {
  it('splits totals per firm', () => {
    const by = totalsByFirm({ accounts, txns });
    expect(by.map((f) => f.firm)).toEqual(['Firm A', 'Firm B']);
    expect(by[0].totals.spent).toBe(220);
    expect(by[1].totals.paidOut).toBe(200);
  });

  it('per-account totals', () => {
    expect(accountTotals('a', txns)).toEqual({ spent: 120, paidOut: 500 });
  });

  it('formats sizes without a currency sign', () => {
    expect(fmtSize(10000)).toBe('10K');
    expect(fmtSize(25000)).toBe('25K');
    expect(fmtSize(1500000)).toBe('1.5M');
  });

  it('days between dates', () => {
    expect(daysBetween('2026-10-01', '2026-10-10')).toBe(9);
  });
});

describe('sanitizePropState', () => {
  it('drops malformed rows and keeps valid ones', () => {
    const s = sanitizePropState({
      accounts: [accounts[0], { id: 'x', firm: '', size: 1, status: 'funded', openedOn: '2026-01-01' }, { id: 'y', firm: 'F', size: 1, status: 'weird', openedOn: '2026-01-01' }],
      txns: [txns[0], { id: 'z', accountId: 'a', date: 'bad', type: 'fee', amount: 1 }, { id: 'w', accountId: 'a', date: '2026-01-01', type: 'fee', amount: -5 }],
    });
    expect(s.accounts.map((a) => a.id)).toEqual(['a']);
    expect(s.txns.map((t) => t.id)).toEqual(['1']);
  });

  it('handles garbage input', () => {
    expect(sanitizePropState(null)).toEqual({ accounts: [], txns: [] });
    expect(sanitizePropState('x')).toEqual({ accounts: [], txns: [] });
  });
});
