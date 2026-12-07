// Class-name helpers shared by the UI primitives (kept out of ui.tsx for fast refresh).

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

export const inputClass = 'w-full h-8 px-2.5 bg-raise border border-rule-2 text-fg outline-none placeholder:text-fg-3 hover:border-fg-3 focus:border-accent';

/** Green, red or grey text for a signed number. */
export function toneOf(v: number | null | undefined): 'up' | 'down' | 'flat' {
  return v == null || v === 0 ? 'flat' : v > 0 ? 'up' : 'down';
}

export const toneClass = { up: 'text-up', down: 'text-down', flat: 'text-fg-3' } as const;

/** Standard table cell classes. */
export const th = 'py-2 pr-3 last:pr-0 text-left font-normal text-fg-3 border-b border-rule-2 whitespace-nowrap';
export const td = 'py-2 pr-3 last:pr-0 border-b border-rule whitespace-nowrap';
