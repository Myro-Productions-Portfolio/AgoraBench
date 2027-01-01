import { cn } from '@/lib/utils';

export function KpiCard({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className={cn('border border-primary bg-kpi/90 px-4 py-2 text-center whitespace-nowrap', className)}>
      <div className="text-kpi-num font-semibold tabular-nums text-primary">{value}</div>
      <div className="text-label uppercase text-muted-foreground">{label}</div>
    </div>
  );
}
