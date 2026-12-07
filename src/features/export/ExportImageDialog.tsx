import { useState } from 'react';
import { useShareMode } from '@/features/share-mode/context';
import { captureSections, downloadDataUrl } from '@/features/export/exportImage';
import { fileSlug } from '@/features/settings/journalName';
import { Check, Modal, PrimaryButton, TextButton } from '@/ui/primitives';

const EXPORT_SECTIONS = [
  { id: 'journal-performance', key: 'performance', label: 'Performance' },
  { id: 'journal-accounts', key: 'accounts', label: 'Account balances' },
  { id: 'journal-prop', key: 'prop', label: 'Prop firms' },
] as const;

type Key = (typeof EXPORT_SECTIONS)[number]['key'];

interface Props {
  journalName: string;
  onClose: () => void;
}

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

function todayLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Pick sections, render them into one PNG, preview it, download it. */
export function ExportImageDialog({ journalName, onClose }: Props) {
  const { shareMode, toggleShareMode } = useShareMode();
  const [picked, setPicked] = useState<Set<Key>>(() => new Set(EXPORT_SECTIONS.map((s) => s.key)));
  const [hideAmounts, setHideAmounts] = useState(true);
  const [busy, setBusy] = useState(false);
  const [image, setImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const all = picked.size === EXPORT_SECTIONS.length;
  const chosen = EXPORT_SECTIONS.filter((s) => picked.has(s.key));
  const filename = `${fileSlug(journalName)}-${all ? 'overview' : chosen.map((s) => s.key).join('-')}-${todayLocal()}.png`;

  function toggle(key: Key, on: boolean) {
    setPicked((cur) => {
      const next = new Set(cur);
      if (on) next.add(key); else next.delete(key);
      return next;
    });
  }

  async function generate() {
    setError(null);
    const nodes = chosen.map((s) => document.getElementById(s.id)).filter((n): n is HTMLElement => !!n);
    if (nodes.length === 0) { setError('Those sections are not on the page right now.'); return; }
    setBusy(true);
    // Switch share mode for the capture only if it differs from the choice, then put it back.
    const flip = hideAmounts !== shareMode;
    try {
      if (flip) { toggleShareMode(); await nextFrame(); }
      const date = new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
      setImage(await captureSections(nodes, { title: journalName, subtitle: date }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create the image');
    } finally {
      if (flip) toggleShareMode();
      setBusy(false);
    }
  }

  if (image) {
    return (
      <Modal
        title="Export image"
        description={filename}
        onClose={onClose}
        width="w-[880px]"
        footer={
          <>
            <TextButton onClick={() => setImage(null)} className="mr-auto">Change sections</TextButton>
            <TextButton onClick={onClose}>Close</TextButton>
            <PrimaryButton onClick={() => downloadDataUrl(image, filename)}>Download PNG</PrimaryButton>
          </>
        }
      >
        <img src={image} alt="Preview of the exported image" className="block w-full h-auto border border-rule" />
      </Modal>
    );
  }

  return (
    <Modal
      title="Export image"
      description="Save sections of the journal as one PNG."
      onClose={onClose}
      width="w-[420px]"
      footer={
        <>
          <TextButton onClick={onClose}>Cancel</TextButton>
          <PrimaryButton onClick={generate} disabled={busy || chosen.length === 0}>
            {busy ? 'Creating...' : 'Create image'}
          </PrimaryButton>
        </>
      }
    >
      <fieldset className="space-y-2.5">
        <legend className="mb-2.5 text-fg-3">Sections</legend>
        <Check checked={all} onChange={(on) => setPicked(new Set(on ? EXPORT_SECTIONS.map((s) => s.key) : []))}>All</Check>
        <div className="pl-5 space-y-2.5">
          {EXPORT_SECTIONS.map((s) => (
            <div key={s.key}>
              <Check checked={picked.has(s.key)} onChange={(on) => toggle(s.key, on)}>{s.label}</Check>
            </div>
          ))}
        </div>
      </fieldset>
      <div className="mt-5 pt-4 border-t border-rule">
        <Check checked={hideAmounts} onChange={setHideAmounts}>Hide dollar amounts</Check>
        <p className="mt-1 pl-5 text-[12px] text-fg-3">Same as share mode: amounts become %, R or •••.</p>
      </div>
      {error && <p role="alert" className="mt-4 text-down">{error}</p>}
    </Modal>
  );
}
