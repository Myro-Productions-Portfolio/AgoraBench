import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import type { Tone } from '@/lib/status';

const DOT: Record<Tone, string> = {
  up: 'bg-up',
  down: 'bg-down',
  soon: 'bg-soon',
  neutral: 'bg-divider',
};

export function StatusBadge({ tone, children, className }: { tone: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-label font-medium whitespace-nowrap', className)}>
      <span aria-hidden="true" className={cn('size-2 shrink-0', DOT[tone])} />
      {children}
    </span>
  );
}
