import { useId, type ReactNode } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export function Panel({
  title,
  aside,
  children,
  className,
  bodyClassName,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  const id = useId();
  return (
    <Card
      role="region"
      aria-labelledby={id}
      className={cn('min-h-0 gap-0 border border-primary bg-card py-0 ring-0', className)}
    >
      <div className="flex min-h-8 items-center justify-between gap-2 bg-header-bar px-3 py-1">
        <h2 id={id} className="text-title font-semibold text-foreground">
          {title}
        </h2>
        {aside}
      </div>
      <CardContent className={cn('flex min-h-0 flex-1 flex-col gap-2 p-3', bodyClassName)}>{children}</CardContent>
    </Card>
  );
}
