import type { CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  rowPaginationFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
  type OnChangeFn,
  type RowData,
  type SortingState,
} from '@tanstack/react-table';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

export const dataTableFeatures = tableFeatures({ rowPaginationFeature, rowSortingFeature });
export type DataTableFeatures = typeof dataTableFeatures;

export const ROW_H = 52;
export const HEAD_H = 32;
export const SCROLLBAR_H = 12;
// A column without a width takes what is left; below 768 px the table scrolls sideways instead of squeezing it past the floor.
const FLEX_FLOOR_MD = 120;
const FLEX_FLOOR_SM = 240;

function Arrow({ children }: { children: string }) {
  return (
    <span aria-hidden="true" className="inline-block text-lg leading-[0]">
      {children}
    </span>
  );
}

export function DataTable<T extends RowData>({
  containerRef,
  label,
  columns,
  widths,
  data,
  rowCount,
  pageIndex,
  pageSize,
  sorting,
  onSortingChange,
  loading,
  rowHref,
}: {
  containerRef: (el: HTMLDivElement | null) => void;
  label: string;
  // TanStack's own column-array type erases each accessor's value type
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  columns: ColumnDef<DataTableFeatures, T, any>[];
  widths: Record<string, number>;
  data: T[];
  rowCount: number;
  pageIndex: number;
  pageSize: number;
  sorting: SortingState;
  onSortingChange: OnChangeFn<SortingState>;
  loading: boolean;
  rowHref: (row: T) => string;
}) {
  const navigate = useNavigate();
  const table = useTable({
    features: dataTableFeatures,
    columns,
    data,
    manualPagination: true,
    manualSorting: true,
    rowCount,
    state: { pagination: { pageIndex, pageSize }, sorting },
    onSortingChange,
  });

  const leaf = table.getAllLeafColumns();
  const fixed = leaf.reduce((w, c) => w + (widths[c.id] ?? 0), 0);
  const flexible = leaf.filter((c) => widths[c.id] === undefined).length;

  return (
    <div
      ref={containerRef}
      style={
        {
          '--fit-min': `${HEAD_H + 3 * ROW_H + SCROLLBAR_H}px`,
          '--tbl-md': `${fixed + flexible * FLEX_FLOOR_MD}px`,
          '--tbl-sm': `${fixed + flexible * FLEX_FLOOR_SM}px`,
        } as CSSProperties
      }
      className="min-h-(--fit-min) flex-1 [contain:size] [&>[data-slot=table-container]]:h-full [&>[data-slot=table-container]]:overflow-y-hidden"
    >
      <Table aria-label={label} aria-busy={loading} className="min-w-(--tbl-md) table-fixed border-separate border-spacing-0 max-md:min-w-(--tbl-sm)">
        <TableHeader>
          {table.getHeaderGroups().map((hg) => (
            <TableRow key={hg.id} className="border-0 hover:bg-transparent">
              {hg.headers.map((h) => {
                const sort = h.column.getCanSort() ? h.column.getIsSorted() : undefined;
                return (
                  <TableHead
                    key={h.id}
                    style={{ width: widths[h.column.id], height: HEAD_H }}
                    aria-sort={sort === undefined ? undefined : sort === 'asc' ? 'ascending' : sort === 'desc' ? 'descending' : 'none'}
                    className="sticky top-0 border-b border-divider bg-card px-2 py-0 text-label uppercase text-muted-foreground"
                  >
                    {h.column.getCanSort() ? (
                      <button
                        type="button"
                        onClick={h.column.getToggleSortingHandler()}
                        className="inline-flex min-h-6 items-center gap-1 uppercase hover:text-primary pointer-coarse:min-h-11"
                      >
                        <table.FlexRender header={h} />
                        <Arrow>{sort === 'asc' ? '▲' : sort === 'desc' ? '▼' : '▾'}</Arrow>
                      </button>
                    ) : (
                      <table.FlexRender header={h} />
                    )}
                  </TableHead>
                );
              })}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {loading
            ? Array.from({ length: pageSize }, (_, i) => (
                <TableRow key={`sk-${i}`} className="border-0" style={{ height: ROW_H }}>
                  {table.getAllLeafColumns().map((c) => (
                    <TableCell key={c.id} className="border-b border-divider px-2 py-0" style={{ height: ROW_H }}>
                      <Skeleton className="h-4 w-3/4" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            : table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  className={cn('cursor-pointer border-0')}
                  style={{ height: ROW_H }}
                  onClick={(e) => {
                    if ((e.target as HTMLElement).closest('a,button')) return;
                    navigate(rowHref(row.original));
                  }}
                >
                  {row.getAllCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      className="overflow-hidden border-b border-divider px-2 py-0 text-body"
                      style={{ height: ROW_H }}
                    >
                      <table.FlexRender cell={cell} />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
        </TableBody>
      </Table>
    </div>
  );
}
