import { partyOf } from '@/lib/status';
import { cn } from '@/lib/utils';

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
}

export function AgentName({
  name,
  alignment,
  className,
}: {
  name: string | null | undefined;
  alignment: string | null | undefined;
  className?: string;
}) {
  if (!name) return <span className="text-muted-foreground">–</span>;
  const party = partyOf(alignment);
  return (
    <span className={cn('inline-flex max-w-full items-center gap-1.5 whitespace-nowrap', className)}>
      <span
        aria-hidden="true"
        className={cn(
          'inline-flex size-6 shrink-0 items-center justify-center text-label font-semibold text-primary-foreground',
          party ? party.swatch : 'bg-divider',
        )}
      >
        {initials(name)}
      </span>
      <span className="truncate">{name}</span>
      {party && <span className="shrink-0 text-muted-foreground">· {party.label}</span>}
    </span>
  );
}
