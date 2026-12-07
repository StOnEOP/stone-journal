import type { ReactNode } from 'react';

/** One Settings row: title and description on the left, controls on the right. */
export function Row({ title, description, children }: { title: string; description: ReactNode; children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-x-10 gap-y-3 py-6 border-b border-rule first:pt-2">
      <div>
        <h3 className="font-bold">{title}</h3>
        <p className="mt-1 text-fg-3">{description}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
