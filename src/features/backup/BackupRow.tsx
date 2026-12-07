import { useRef, useState } from 'react';
import { Button, Check, Modal, PrimaryButton, TextButton } from '@/ui/primitives';
import { Row } from '@/features/settings/Row';
import { LOCAL_MODE } from '@/lib/mode';
import {
  applyRestore, backupFilename, buildBackup, lastBackupAt, markBackedUp, parseBackup, planRestore,
  type Backup, type RestorePlan,
} from '@/features/backup/backup';

function download(filename: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

export function BackupRow() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [last, setLast] = useState(lastBackupAt);
  const [pending, setPending] = useState<{ backup: Backup; plan: RestorePlan } | null>(null);
  const [replace, setReplace] = useState(false);

  async function exportBackup() {
    setBusy(true); setError(null);
    try {
      const b = await buildBackup();
      download(backupFilename(), JSON.stringify(b, null, 2));
      markBackedUp();
      setLast(lastBackupAt());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Backup failed');
    } finally { setBusy(false); }
  }

  async function chooseFile(file: File | undefined) {
    if (!file) return;
    setBusy(true); setError(null);
    try {
      const backup = parseBackup(await file.text());
      const plan = await planRestore(backup);
      setReplace(false);
      setPending({ backup, plan });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read that file');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function restore() {
    if (!pending) return;
    setBusy(true); setError(null);
    try {
      await applyRestore(pending.backup, pending.plan, replace);
      // Reload so every section reads the restored data.
      window.location.reload();
    } catch (e) {
      setError(`Restore stopped: ${e instanceof Error ? e.message : 'unknown error'}. Trades added before the error are kept; restoring the same file again skips them.`);
      setPending(null);
      setBusy(false);
    }
  }

  const description = LOCAL_MODE
    ? 'Your journal lives only in this browser. Download a backup regularly: clearing site data, or a different browser or address, starts empty.'
    : 'A copy of every trade and setting in one file. Restoring also moves a journal between setups, for example from local to synced.';

  return (
    <Row id="setup-backup" title="Backup" description={description}>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <Button onClick={exportBackup} disabled={busy}>Download backup</Button>
        <TextButton onClick={() => fileRef.current?.click()} disabled={busy}>Restore from a backup file</TextButton>
        <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => chooseFile(e.target.files?.[0])} />
      </div>
      <p className="mt-2 text-[12px] text-fg-3">
        {last ? `Last backup from this browser: ${new Date(last).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}.` : 'No backup downloaded from this browser yet.'}
        {' '}Restoring only adds. It never deletes or changes trades already here.
      </p>
      {error && <p role="alert" className="mt-3 py-2.5 border-y border-down text-down">{error}</p>}

      {pending && (
        <Modal
          title="Restore backup"
          description={`Made ${new Date(pending.backup.exportedAt).toLocaleString()}`}
          onClose={() => !busy && setPending(null)}
          footer={
            <>
              <TextButton onClick={() => setPending(null)} disabled={busy}>Cancel</TextButton>
              <PrimaryButton onClick={restore} disabled={busy}>{busy ? 'Restoring...' : 'Restore'}</PrimaryButton>
            </>
          }
        >
          <ul className="space-y-1.5">
            <li>{plural(pending.plan.newTrades.length, 'trade')} will be added.</li>
            {pending.plan.alreadyHere > 0 && <li className="text-fg-3">{plural(pending.plan.alreadyHere, 'trade')} already here will be skipped.</li>}
            {pending.plan.settings.filter((s) => !s.journalHasOwn).map((s) => (
              <li key={s.key}>Your {s.label} will be restored.</li>
            ))}
          </ul>
          {pending.plan.settings.some((s) => s.journalHasOwn) && (
            <div className="mt-4 pt-3 border-t border-rule">
              <p className="text-fg-3 mb-2">
                This journal already has its own {pending.plan.settings.filter((s) => s.journalHasOwn).map((s) => s.label).join(', ')}. They are kept unless you choose:
              </p>
              <Check checked={replace} onChange={setReplace}>Replace them with the backup's</Check>
            </div>
          )}
        </Modal>
      )}
    </Row>
  );
}
