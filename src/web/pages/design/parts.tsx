import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function Section({ id, title, lead, children }: { id: string; title: string; lead?: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-4 border-t border-frame py-6">
      <h2 className="font-serif text-headline text-foreground">{title}</h2>
      {lead && <p className="mt-1 max-w-3xl text-body text-muted-foreground">{lead}</p>}
      <div className="mt-4 flex flex-col gap-6">{children}</div>
    </section>
  );
}

export function Block({ title, note, children, className }: { title: string; note?: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn('min-w-0', className)}>
      <h3 className="text-title text-foreground">{title}</h3>
      {note && <p className="mb-2 max-w-3xl text-body text-muted-foreground">{note}</p>}
      {!note && <div className="mb-2" />}
      {children}
    </div>
  );
}

export function Example({ title, caption, children, tone }: { title: string; caption?: string; children: ReactNode; tone?: 'do' | 'dont' }) {
  return (
    <div className="flex min-w-0 flex-col border border-border bg-card">
      <div className={cn('border-b border-divider px-3 py-1.5 text-label uppercase', tone === 'dont' ? 'text-destructive' : 'text-foreground')}>
        {tone === 'dont' ? 'Don’t' : tone === 'do' ? 'Do' : title}
      </div>
      <div className="flex flex-1 flex-wrap items-start gap-3 p-3">{children}</div>
      {caption && <p className="border-t border-divider px-3 py-2 text-body text-muted-foreground">{caption}</p>}
    </div>
  );
}

const DEFAULT_STATES = ['default', 'hover', 'focus', 'active', 'disabled'] as const;

export function StateMatrix<Row extends string>({
  rows,
  states = DEFAULT_STATES,
  render,
}: {
  rows: readonly Row[];
  states?: readonly string[];
  render: (row: Row, state: string) => ReactNode;
}) {
  return (
    <div className="overflow-x-auto border border-border">
      <table className="w-full min-w-[560px] border-separate border-spacing-x-3 border-spacing-y-2">
        <thead>
          <tr>
            <th />
            {states.map((s) => (
              <th key={s} scope="col" className="text-left font-mono text-code font-normal text-muted-foreground">
                {s}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row}>
              <th scope="row" className="pr-2 text-left font-mono text-code font-normal text-muted-foreground">
                {row}
              </th>
              {states.map((s) => (
                <td key={s}>{render(row, s)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* Spread onto a component to pin a state without interaction (see the custom variants in globals.css). */
export function previewState(state: string): { disabled?: true; 'data-preview'?: string } {
  if (state === 'disabled') return { disabled: true };
  if (state === 'hover' || state === 'focus' || state === 'active') return { 'data-preview': state };
  return {};
}
