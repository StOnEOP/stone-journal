import type { UndoToastState } from '@/ui/useUndoToast';

export function UndoToast({ toast, onUndo }: { toast: UndoToastState | null; onUndo: () => void }) {
  if (!toast) return null;
  return (
    <div
      role="status"
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[60] flex items-center gap-6 border border-rule-2 bg-raise px-4 py-3 text-fg max-w-[calc(100vw-32px)]"
    >
      <span className="truncate">{toast.message}</span>
      <button type="button" onClick={onUndo} className="font-medium text-accent hover:text-accent-hover">Undo</button>
    </div>
  );
}
