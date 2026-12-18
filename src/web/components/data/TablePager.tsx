import { Button } from '@/components/ui/button';

function Arrow({ children }: { children: string }) {
  return (
    <span aria-hidden="true" className="inline-block text-lg leading-[0]">
      {children}
    </span>
  );
}

const fmt = (n: number) => n.toLocaleString('en-US');

export function pageWindow(page: number, pages: number): (number | 'gap')[] {
  const nums = [...new Set([1, page - 1, page, page + 1, pages].filter((x) => x >= 1 && x <= pages))].sort((a, b) => a - b);
  const out: (number | 'gap')[] = [];
  nums.forEach((n, i) => {
    if (i && n - nums[i - 1]! > 1) out.push('gap');
    out.push(n);
  });
  return out;
}

export function TablePager({
  page,
  pageSize,
  total,
  onPage,
}: {
  page: number;
  pageSize: number;
  total: number | null;
  onPage: (page: number) => void;
}) {
  const pages = total === null || pageSize <= 0 ? 1 : Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, pages);
  const from = total ? (current - 1) * pageSize + 1 : 0;
  const to = total ? Math.min(current * pageSize, total) : 0;
  const btn = 'min-h-6 min-w-6 border-divider bg-secondary px-1.5 text-label text-muted-foreground pointer-coarse:min-h-11 pointer-coarse:min-w-11';

  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-end gap-1 text-label text-muted-foreground">
      <span className="mr-auto" aria-live="polite">
        {total === null ? '–' : `${fmt(from)}–${fmt(to)} of ${fmt(total)}`}
      </span>
      <Button
        variant="outline"
        size="xs"
        className={btn}
        aria-label="Previous page"
        disabled={current <= 1}
        onClick={() => onPage(current - 1)}
      >
        <Arrow>‹</Arrow>
      </Button>
      {pageWindow(current, pages).map((p, i) =>
        p === 'gap' ? (
          <span key={`gap-${i}`} aria-hidden="true" className="min-w-3.5 text-center">
            …
          </span>
        ) : (
          <Button
            key={p}
            variant="outline"
            size="xs"
            className={`${btn} aria-[current=page]:border-primary aria-[current=page]:text-primary`}
            aria-label={`Page ${p}`}
            aria-current={p === current ? 'page' : undefined}
            onClick={() => p !== current && onPage(p)}
          >
            {fmt(p)}
          </Button>
        ),
      )}
      <Button
        variant="outline"
        size="xs"
        className={btn}
        aria-label="Next page"
        disabled={current >= pages}
        onClick={() => onPage(current + 1)}
      >
        <Arrow>›</Arrow>
      </Button>
    </nav>
  );
}
