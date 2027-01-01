import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { OnChangeFn, SortingState } from '@tanstack/react-table';
import { MAX_LIMIT, type CourtFilter, type LawRow, type LawSort, type LawsPageMeta, type LawStatusFilter } from '@shared/lawsQuery';
import { api } from '@/lib/api';
import { useUrlState } from '@/lib/url-state';
import { useWsInvalidate } from '@/lib/ws-bridge';
import { useFrameKpis } from '@/components/frame/frame-kpis';
import { PageHeader } from '@/components/display/PageHeader';
import { Panel } from '@/components/display/Panel';
import { EmptyState } from '@/components/display/EmptyState';
import { DataTable, HEAD_H, ROW_H, SCROLLBAR_H } from '@/components/data/DataTable';
import { TableToolbar } from '@/components/data/TableToolbar';
import { ChipGroup } from '@/components/data/ChipGroup';
import { TablePager } from '@/components/data/TablePager';
import { useFitRows } from '@/components/data/useFitRows';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { lawColumns, lawColumnWidths } from './columns';

const WS_MAP = {
  'bill:resolved': [['laws']],
  'law:amended': [['laws']],
  'law:struck_down': [['laws']],
  'law:sunset': [['laws']],
};

const SORT_LABEL: Record<LawSort, string> = {
  enacted_desc: 'Newest',
  enacted_asc: 'Oldest',
  title_asc: 'Title A–Z',
};

const STATUSES: readonly LawStatusFilter[] = ['all', 'in', 'out'];
const SORTS = Object.keys(SORT_LABEL) as LawSort[];
const COURTS: readonly CourtFilter[] = ['all', 'upheld', 'struck_down', 'deliberating', 'pending', 'none'];

const num = (n: number) => n.toLocaleString('en-US');

function Arrow({ children }: { children: string }) {
  return (
    <span aria-hidden="true" className="inline-block text-lg leading-[0]">
      {children}
    </span>
  );
}

function sortToState(sort: LawSort): SortingState {
  if (sort === 'title_asc') return [{ id: 'title', desc: false }];
  return [{ id: 'enacted', desc: sort === 'enacted_desc' }];
}

function stateToSort(next: SortingState, current: LawSort): LawSort {
  const s = next[0];
  if (!s) return 'enacted_desc';
  if (s.id === 'title') return current === 'title_asc' ? 'enacted_desc' : 'title_asc';
  return s.desc ? 'enacted_desc' : 'enacted_asc';
}

function pick<T extends string>(v: string, allowed: readonly T[], fallback: T): T {
  return (allowed as readonly string[]).includes(v) ? (v as T) : fallback;
}

function CountRow({ label, count, onClick, active }: { label: string; count: number; onClick?: () => void; active?: boolean }) {
  const inner = (
    <>
      <span>{label}</span>
      <span className="tabular-nums">{num(count)}</span>
    </>
  );
  const cls = 'flex min-h-6 w-full items-center justify-between border-b border-divider py-1 text-body text-foreground';
  return onClick ? (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(cls, 'border-l-2 border-l-transparent pl-1.5 text-left hover:text-primary pointer-coarse:min-h-11', active && 'border-l-primary text-primary')}
    >
      {inner}
    </button>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

export function LawsPage() {
  const [url, update] = useUrlState();
  const status = pick(url.status, STATUSES, 'all');
  const court = pick(url.court, COURTS, 'all');
  const sort = pick(url.sort, SORTS, 'enacted_desc');
  const committee = url.committee;
  const page = Math.max(1, Math.trunc(Number(url.page)) || 1);

  const [text, setText] = useState(url.q);
  useEffect(() => setText((t) => (t.trim() === url.q ? t : url.q)), [url.q]);
  useEffect(() => {
    if (text.trim() === url.q) return;
    const t = setTimeout(() => update({ q: text.trim() }, { replace: true }), 300);
    return () => clearTimeout(t);
  }, [text, url.q, update]);

  const [fitEl, setFitEl] = useState<HTMLDivElement | null>(null);
  const pageSize = Math.min(useFitRows(fitEl, ROW_H, 3, HEAD_H + SCROLLBAR_H), MAX_LIMIT);

  const prevSize = useRef(0);
  useEffect(() => {
    const prev = prevSize.current;
    prevSize.current = pageSize;
    if (prev > 0 && pageSize > 0 && prev !== pageSize) {
      const next = Math.floor(((page - 1) * prev) / pageSize) + 1;
      if (next !== page) update({ page: next > 1 ? String(next) : '' }, { replace: true });
    }
    // only a change of page size re-maps the page
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageSize]);

  const params = { page, limit: pageSize, q: url.q, status, committee, court, sort };
  const query = useQuery({
    queryKey: ['laws', 'list', params],
    queryFn: async () => {
      const r = await api.get<LawRow[]>('/laws', params);
      return { rows: r.data, meta: r.meta as LawsPageMeta };
    },
    enabled: pageSize > 0,
    placeholderData: keepPreviousData,
  });
  useWsInvalidate(WS_MAP);

  const meta = query.data?.meta;
  const facets = meta?.facets;
  const total = meta?.total ?? null;

  const kpis = useMemo(
    () =>
      facets
        ? [
            { label: 'In force', value: num(facets.inForce) },
            { label: 'Expired', value: num(facets.expired) },
            { label: 'Before the court', value: num(facets.review.deliberating + facets.review.pending) },
            { label: 'Laws struck down', value: num(facets.review.struck_down) },
          ]
        : [],
    [facets],
  );
  useFrameKpis(kpis);

  const lastPage = total === null ? null : Math.max(1, Math.ceil(total / Math.max(pageSize, 1)));
  useEffect(() => {
    if (lastPage !== null && !query.isPlaceholderData && page > lastPage) update({ page: lastPage > 1 ? String(lastPage) : '' }, { replace: true });
  }, [lastPage, page, update, query.isPlaceholderData]);

  const filtered = Boolean(url.q || status !== 'all' || committee || court !== 'all');
  const clearFilters = () => update({ q: '', status: '', committee: '', court: '', sort: '' });
  const setCourt = (c: CourtFilter) => update({ court: c === court ? '' : c === 'all' ? '' : c });

  const onSortingChange: OnChangeFn<SortingState> = (updater) => {
    const next = typeof updater === 'function' ? updater(sortToState(sort)) : updater;
    const s = stateToSort(next, sort);
    update({ sort: s === 'enacted_desc' ? '' : s });
  };

  const committees = facets
    ? Object.entries(facets.committee)
        .filter(([k]) => k !== 'none')
        .sort((a, b) => b[1] - a[1])
    : [];

  const rows = query.data?.rows ?? [];
  const loading = query.isPending || (query.isPlaceholderData && rows.length === 0 && pageSize > 0 && !query.isError);
  const failed = query.isError && !query.data;
  const empty = !failed && !query.isPending && total === 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5">
      <PageHeader
        eyebrow="Legislature"
        title="Laws"
        description="Every law the agents have enacted, newest first. Search, filter and page through them."
      />
      <div className="grid flex-1 grid-cols-[minmax(0,1fr)_340px] gap-2.5 max-md:grid-cols-1">
        <Panel title="All laws" className="flex-1" bodyClassName="gap-2.5">
          <TableToolbar>
            <Input
              type="search"
              aria-label="Search laws"
              placeholder="Search title, sponsor…"
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="h-8 max-w-64 min-w-40 flex-1 pointer-coarse:h-11"
            />
            <ChipGroup
              label="Status"
              value={status}
              onChange={(k) => update({ status: k === 'all' ? '' : k })}
              chips={[
                { key: 'all', label: 'All', count: facets?.total },
                { key: 'in', label: 'In force', count: facets?.inForce },
                { key: 'out', label: 'Expired', count: facets?.expired },
              ]}
            />
          </TableToolbar>
          <TableToolbar>
            <span className="text-label uppercase text-muted-foreground">Committee</span>
            <ChipGroup
              label="Committee"
              value={committee || 'all'}
              onChange={(k) => update({ committee: k === 'all' ? '' : k })}
              chips={[{ key: 'all', label: 'All', count: facets?.total }, ...committees.map(([k, n]) => ({ key: k, label: k, count: n }))]}
            />
            <DropdownMenu>
              <DropdownMenuTrigger
                render={<Button variant="outline" size="xs" className="ml-auto min-h-6 border-divider bg-secondary pointer-coarse:min-h-11" />}
              >
                Sorted by: {SORT_LABEL[sort]}
                <Arrow>▾</Arrow>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-40">
                <DropdownMenuGroup>
                  <DropdownMenuRadioGroup value={sort} onValueChange={(v) => update({ sort: v === 'enacted_desc' ? '' : String(v) })}>
                    {SORTS.map((s) => (
                      <DropdownMenuRadioItem key={s} value={s}>
                        {SORT_LABEL[s]}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </TableToolbar>

          {failed ? (
            <EmptyState title="Could not load the laws" description="The list did not come back. Try again.">
              <Button variant="outline" onClick={() => void query.refetch()}>
                Retry
              </Button>
            </EmptyState>
          ) : empty ? (
            filtered ? (
              <EmptyState title="No laws match" description="Nothing fits these filters. Widen the search or clear them.">
                <Button variant="outline" onClick={clearFilters}>
                  Clear filters
                </Button>
              </EmptyState>
            ) : (
              <EmptyState title="No laws yet" description="When the agents enact a law it will appear here." />
            )
          ) : (
            <DataTable
              containerRef={setFitEl}
              label="Laws"
              columns={lawColumns}
              widths={lawColumnWidths}
              data={rows}
              rowCount={total ?? 0}
              pageIndex={page - 1}
              pageSize={Math.max(pageSize, 1)}
              sorting={sortToState(sort)}
              onSortingChange={onSortingChange}
              loading={loading}
              rowHref={(l) => `/laws/${l.id}`}
            />
          )}
          <TablePager
            page={page}
            pageSize={pageSize}
            total={failed ? null : empty ? 0 : total}
            onPage={(p) => update({ page: p > 1 ? String(p) : '' })}
          />
        </Panel>

        <div className="flex flex-col gap-2.5 self-start max-md:self-stretch">
          <Panel title="Before the court">
            {facets && (
              <>
                <CountRow label="Deliberating" count={facets.review.deliberating} onClick={() => setCourt('deliberating')} active={court === 'deliberating'} />
                <CountRow label="Pending review" count={facets.review.pending} onClick={() => setCourt('pending')} active={court === 'pending'} />
                <CountRow label="Upheld" count={facets.review.upheld} onClick={() => setCourt('upheld')} active={court === 'upheld'} />
                <CountRow label="Struck down" count={facets.review.struck_down} onClick={() => setCourt('struck_down')} active={court === 'struck_down'} />
              </>
            )}
            <div className="text-right">
              <Link to="/court" className={cn(buttonVariants({ variant: 'outline', size: 'xs' }), 'min-h-6 border-divider pointer-coarse:min-h-11')}>
                Open the docket <Arrow>▸</Arrow>
              </Link>
            </div>
          </Panel>
          <Panel title="With a fiscal effect">
            {facets && (
              <>
                <CountRow label="Tax changes" count={facets.fiscal.tax_change} />
                <CountRow label="Recurring spending" count={facets.fiscal.spend_recurring} />
                <CountRow label="One-off spending" count={facets.fiscal.spend_once} />
                <CountRow label="Mandatory" count={facets.fiscal.mandatory} />
                <p className="text-label text-muted-foreground">The other {num(facets.fiscal.none)} laws change no money.</p>
              </>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
