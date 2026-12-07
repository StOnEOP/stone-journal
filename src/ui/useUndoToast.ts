import { useCallback, useEffect, useRef, useState } from 'react';

/** How long the Undo toast stays up. Trade deletes wait DELETE_DELAY_MS (longer) before reaching the server. */
export const UNDO_TOAST_MS = 7000;

export interface UndoToastState { message: string; undo: () => void }

/**
 * Undo instead of confirm() dialogs (Don Norman: make actions reversible).
 * `offer` shows one toast at a time; a new offer replaces the old one.
 */
export function useUndoToast() {
  const [toast, setToast] = useState<UndoToastState | null>(null);
  const timer = useRef<number | null>(null);

  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);

  const dismiss = useCallback(() => {
    if (timer.current) window.clearTimeout(timer.current);
    setToast(null);
  }, []);

  const offer = useCallback((message: string, undo: () => void) => {
    if (timer.current) window.clearTimeout(timer.current);
    setToast({ message, undo });
    timer.current = window.setTimeout(() => setToast(null), UNDO_TOAST_MS);
  }, []);

  const runUndo = useCallback(() => {
    toast?.undo();
    dismiss();
  }, [toast, dismiss]);

  return { toast, offer, dismiss, runUndo };
}
