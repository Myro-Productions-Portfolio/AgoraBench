import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { cn } from '@/lib/utils';

export interface Chip {
  key: string;
  label: string;
  count?: number;
}

export function ChipGroup({
  label,
  chips,
  value,
  onChange,
  className,
}: {
  label: string;
  chips: readonly Chip[];
  value: string;
  onChange: (key: string) => void;
  className?: string;
}) {
  return (
    <ToggleGroup
      aria-label={label}
      value={[value]}
      onValueChange={(next) => {
        const key = next.find((k) => k !== value) ?? next[0];
        if (key !== undefined) onChange(key);
      }}
      spacing={1}
      className={cn('flex-wrap', className)}
    >
      {chips.map((c) => (
        <ToggleGroupItem
          key={c.key}
          value={c.key}
          className="h-auto min-h-6 border border-divider bg-secondary px-2 py-0.5 text-label font-normal text-muted-foreground hover:border-primary aria-pressed:border-primary aria-pressed:bg-secondary aria-pressed:text-primary pointer-coarse:min-h-11"
        >
          {c.label}
          {c.count !== undefined && <b className="ml-1 font-semibold text-foreground tabular-nums">{c.count.toLocaleString('en-US')}</b>}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
