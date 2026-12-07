import { cx, inputClass } from '@/ui/classes';
import { useEffect, type ButtonHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type InputHTMLAttributes } from 'react';

// Shared primitives for the journal UI. Sections are separated by a rule and a
// bold title, never by boxes. Keep every screen built from these.

/** A page section: strong rule, bold title, optional description and actions. */
export function Section({ id, title, description, actions, children, className, hideActionsInExport = false }: {
  id?: string;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Leave the action buttons out of exported images. */
  hideActionsInExport?: boolean;
}) {
  return (
    <section id={id} className={cx('scroll-mt-16', className)}>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-t border-rule-2 pt-3 mb-4">
        <div className="min-w-0">
          <h2 className="text-[15px] font-bold tracking-[-0.01em] text-fg">{title}</h2>
          {description && <p className="mt-0.5 text-fg-3">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-x-5 gap-y-2" {...(hideActionsInExport ? { 'data-capture-hide': '' } : {})}>{actions}</div>}
      </div>
      {children}
    </section>
  );
}

/** Bold sub-heading inside a section, with an optional quiet note on the right. */
export function SubHeading({ children, aside, className }: { children: ReactNode; aside?: ReactNode; className?: string }) {
  return (
    <div className={cx('flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 mb-2.5', className)}>
      <h3 className="font-bold text-fg">{children}</h3>
      {aside && <div className="text-fg-3">{aside}</div>}
    </div>
  );
}

/**
 * Row of stats separated by hairlines. The 1px grid gap shows the rule colour
 * between cells; the negative margin keeps the first column flush with titles.
 */
export function StatRow({ cols, children }: { cols: 5 | 6; children: ReactNode }) {
  return (
    <div className="border-y border-rule overflow-hidden">
      <div className={cx('-mx-px grid gap-px bg-rule grid-cols-2', cols === 5 ? 'lg:grid-cols-5' : 'md:grid-cols-3 lg:grid-cols-6')}>
        {children}
      </div>
    </div>
  );
}

export function Stat({ label, value, sub, tone, dim, action, title }: {
  label: ReactNode;
  value: ReactNode;
  sub?: ReactNode;
  tone?: 'up' | 'down' | 'flat';
  /** Greyed out: low sample or not available yet. */
  dim?: boolean;
  action?: ReactNode;
  title?: string;
}) {
  const color = dim ? 'text-fg-3' : tone === 'up' ? 'text-up' : tone === 'down' ? 'text-down' : tone === 'flat' ? 'text-fg-2' : 'text-fg';
  return (
    <div className="group relative bg-bg py-3 px-3.5" title={title}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-fg-3">{label}</span>
        {action}
      </div>
      <div className={cx('mt-1.5 mb-1 text-[24px] font-medium leading-[1.15] tracking-[-0.02em]', color)}>{value}</div>
      {sub != null && <div className="text-[12px] text-fg-3">{sub}</div>}
    </div>
  );
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement>;

/** Filled orange. One per view: the main thing to do. */
export function PrimaryButton({ className, ...p }: BtnProps) {
  return <button type="button" {...p} className={cx('h-[30px] px-3.5 bg-accent text-black font-medium hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed', className)} />;
}

/** Outlined. Secondary actions that still deserve a button. */
export function Button({ className, ...p }: BtnProps) {
  return <button type="button" {...p} className={cx('h-[30px] px-3.5 border border-rule-2 text-fg hover:border-fg-3 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:border-rule-2', className)} />;
}

/** Text-only action. */
export function TextButton({ className, danger, ...p }: BtnProps & { danger?: boolean }) {
  return <button type="button" {...p} className={cx('text-fg-2 hover:text-fg disabled:opacity-40 disabled:cursor-not-allowed', danger && 'hover:text-down', className)} />;
}

/** Text options; the active one gets an orange underline. */
export function Segmented<T extends string>({ options, value, onChange, label }: {
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onChange: (v: T) => void;
  label?: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-x-3.5 gap-y-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={cx('py-1 border-b', o.value === value ? 'text-fg border-accent' : 'text-fg-3 border-transparent hover:text-fg')}
        >{o.label}</button>
      ))}
    </div>
  );
}

/** Filter-style select: "Label: value" text on a hairline, no box. */
export function InlineSelect({ label, active, className, children, ...p }: SelectHTMLAttributes<HTMLSelectElement> & { label: string; active?: boolean }) {
  return (
    <label className={cx('relative inline-flex items-center border-b', active ? 'border-accent' : 'border-rule-2', className)}>
      <span className="sr-only">{label}</span>
      <select
        {...p}
        className={cx('appearance-none bg-transparent py-1 pr-4 outline-none cursor-pointer', active ? 'text-fg' : 'text-fg-2 hover:text-fg')}
      >{children}</select>
      <span aria-hidden className="pointer-events-none absolute right-0.5 top-1/2 -mt-0.5 border-4 border-transparent border-t-fg-3" />
    </label>
  );
}

export function Input({ className, invalid, ...p }: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return <input {...p} className={cx(inputClass, invalid && 'border-down hover:border-down', className)} />;
}

export function Select({ className, ...p }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...p} className={cx(inputClass, 'px-2 cursor-pointer', className)} />;
}

export function Field({ label, hint, error, children, className }: {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cx('block', className)}>
      <span className="block mb-1.5 text-fg-3">{label}</span>
      {children}
      {error ? <span className="block mt-1 text-[12px] text-down">{error}</span>
        : hint ? <span className="block mt-1 text-[12px] text-fg-3">{hint}</span> : null}
    </label>
  );
}

/** Joined buttons for a single choice. The selected one is inverted. */
export function Pick<T extends string>({ options, value, onChange, label }: {
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onChange: (v: T) => void;
  label?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex">
      {options.map((o, i) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={cx(
            'flex-1 h-8 px-2 border',
            i > 0 && '-ml-px',
            o.value === value ? 'relative z-[1] bg-fg border-fg text-black' : 'bg-raise border-rule-2 text-fg-2 hover:text-fg',
          )}
        >{o.label}</button>
      ))}
    </div>
  );
}

/** Plain checkbox row. */
export function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <label className="inline-flex items-center gap-2 cursor-pointer text-fg-2 hover:text-fg">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-3.5 accent-[#ff7a00]" />
      {children}
    </label>
  );
}

/** Centered dialog on a dimmed backdrop. Esc and backdrop click close it. */
export function Modal({ title, description, onClose, children, footer, width = 'w-[480px]', className }: {
  title: ReactNode;
  description?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  width?: string;
  className?: string;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" className={cx('max-w-full max-h-[90vh] flex flex-col bg-bg border border-rule-2', width, className)}>
        <div className="flex items-start justify-between gap-4 px-5 pt-4 pb-3 border-b border-rule">
          <div>
            <h3 className="text-[15px] font-bold">{title}</h3>
            {description && <p className="mt-0.5 text-fg-3">{description}</p>}
          </div>
          <TextButton onClick={onClose} aria-label="Close" className="text-[18px] leading-none -mt-0.5">×</TextButton>
        </div>
        <div className="px-5 py-4 overflow-y-auto">{children}</div>
        {footer && <div className="flex items-center justify-end gap-5 px-5 py-3 border-t border-rule">{footer}</div>}
      </div>
    </div>
  );
}
