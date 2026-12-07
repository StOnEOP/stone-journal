import { useState } from 'react';
import { TextButton } from '@/ui/primitives';
import { cx } from '@/ui/classes';
import { LOCAL_MODE } from '@/lib/mode';
import { getSpxApiKey } from '@/features/performance/benchmarkSources';
import { lastBackupAt } from '@/features/backup/backup';

const DISMISS_KEY = 'pq-get-started-dismissed';

interface Props {
  hasAccounts: boolean;
  hasTrades: boolean;
  onAddAccount: () => void;
  onAddTrade: () => void;
  /** Scrolls to a row on the Setup page. */
  onJump: (rowId: string) => void;
}

interface Step { done: boolean; label: string; action: string; onClick: () => void; optional?: boolean }

/**
 * First-run checklist at the top of Setup. Every step is read from real state,
 * so it ticks itself off, and the list disappears once the required steps are done.
 */
export function GetStarted({ hasAccounts, hasTrades, onAddAccount, onAddTrade, onJump }: Props) {
  const [dismissed, setDismissed] = useState(() => {
    try { return localStorage.getItem(DISMISS_KEY) === '1'; } catch { return false; }
  });

  const steps: Step[] = [
    { done: hasAccounts, label: 'Add the exchanges and brokers you trade on, then save', action: 'Add account', onClick: onAddAccount },
    { done: hasTrades, label: 'Log your first trade', action: 'Add trade', onClick: onAddTrade },
  ];
  if (LOCAL_MODE) {
    steps.push({ done: lastBackupAt() != null, label: 'Download a backup. Your journal lives only in this browser', action: 'Go to Backup', onClick: () => onJump('setup-backup') });
    steps.push({ done: getSpxApiKey() !== '', label: 'Compare against the S&P 500 with a free data key', action: 'Go to S&P 500', onClick: () => onJump('setup-spx'), optional: true });
  }

  const required = steps.filter((s) => !s.optional);
  if (dismissed || required.every((s) => s.done)) return null;

  function dismiss() {
    try { localStorage.setItem(DISMISS_KEY, '1'); } catch { /* blocked */ }
    setDismissed(true);
  }

  const doneCount = required.filter((s) => s.done).length;

  return (
    <div className="mb-2 py-6 border-b border-rule">
      <div className="flex items-baseline justify-between gap-4">
        <div>
          <h3 className="font-bold">Get started</h3>
          <p className="mt-1 text-fg-3">{doneCount} of {required.length} done. This list disappears when you finish.</p>
        </div>
        <TextButton onClick={dismiss}>Hide</TextButton>
      </div>
      <ol className="mt-4 border-t border-rule">
        {steps.map((s, i) => {
          const next = !s.done && steps.slice(0, i).every((p) => p.done || p.optional);
          return (
            <li key={s.label} className="flex items-center gap-4 py-3 border-b border-rule">
              <span aria-hidden className={cx('size-3.5 shrink-0 border', s.done ? 'bg-accent border-accent' : 'border-fg-3')} />
              <span className={cx('flex-1', s.done ? 'text-fg-3 line-through' : 'text-fg')}>
                {s.label}{s.optional && <span className="text-fg-3"> (optional)</span>}
                <span className="sr-only">{s.done ? ', done' : ', to do'}</span>
              </span>
              {!s.done && (
                <button
                  type="button"
                  onClick={s.onClick}
                  className={next ? 'text-accent hover:text-accent-hover' : 'text-fg-2 hover:text-fg'}
                >{s.action}</button>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
